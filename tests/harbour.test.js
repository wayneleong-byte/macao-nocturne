import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

// The first red run reports the missing feature as an assertion, not an import crash.
const motion = await import('../src/harbour-motion.js').catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') return {};
  throw error;
});
function stateAt(time) {
  assert.equal(typeof motion.harbourState, 'function', 'harbourState must be implemented');
  return motion.harbourState(time);
}
function near(actual, expected, epsilon = 1e-8) {
  assert.ok(Number.isFinite(actual));
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} differs from ${expected}`);
}
function finiteTree(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value));
  else if (value && typeof value === 'object') Object.values(value).forEach(finiteTree);
}

test('harbour repeats the entire deterministic state every 72 seconds, including negative time', () => {
  for (const time of [-144, -72.25, -1, 0, 7.125, 16, 23, 41, 58, 71.875]) {
    assert.deepEqual(stateAt(time), stateAt(time + 72));
    assert.deepEqual(stateAt(time), stateAt(time));
  }
  assert.notEqual(stateAt(12).ferry.x, stateAt(48).ferry.x);
  near(stateAt(36).progress, .5);
});

test('arrival slows to a fixed berth, boards, retracts gangway, then departs', () => {
  assert.equal(stateAt(8).ferry.phase, 'approaching');
  assert.ok(stateAt(8).ferry.speed > stateAt(15).ferry.speed);
  for (const time of [16, 18, 21, 22, 30, 39, 43, 45.999]) {
    const { ferry } = stateAt(time);
    near(ferry.x, -3); near(ferry.z, 3.6); near(ferry.speed, 0);
    assert.equal(ferry.docked, true);
  }
  assert.equal(stateAt(30).ferry.phase, 'boarding');
  near(stateAt(30).ferry.gangway, 1);
  assert.equal(stateAt(47).ferry.phase, 'departing');
  assert.ok(stateAt(50).ferry.x > stateAt(47).ferry.x);
  near(stateAt(46).ferry.gangway, 0);
  assert.equal(stateAt(66).ferry.visible, false);
});

test('gangway and boarding passengers are never enabled on a moving ferry', () => {
  let boarded = 0;
  for (let i = 0; i <= 14400; i++) {
    const state = stateAt(i / 200);
    const { ferry } = state;
    if (ferry.gangway > 0 || ferry.boarding) {
      assert.equal(ferry.docked, true);
      near(ferry.speed, 0);
      near(ferry.x, -3); near(ferry.z, 3.6);
    }
    for (const person of state.passengers) {
      if (!person.visible) continue;
      boarded++;
      assert.equal(ferry.boarding, true);
      near(ferry.gangway, 1);
      assert.ok(person.x >= -5.05 && person.x <= -4.15);
      assert.ok(person.z >= -3.4 && person.z <= 2.7);
      near(person.y, 1.28);
    }
  }
  assert.ok(boarded > 100);
});

test('all sampled motion and Chinese UI status remain finite and valid', () => {
  for (let i = -720; i <= 1440; i++) {
    const state = stateAt(i / 10);
    finiteTree(state);
    assert.ok(state.progress >= 0 && state.progress <= 1);
    assert.equal(state.traffic, null);
    for (const field of ['primary', 'secondary', 'activity']) assert.match(state[field], /[\u3400-\u9fff]/u);
    for (const vessel of [state.ferry, state.passing]) {
      assert.ok(vessel.opacity >= 0 && vessel.opacity <= 1);
      assert.equal(vessel.visible, vessel.opacity > 0);
      assert.ok(vessel.z > 2 && vessel.z < 13);
      // Whole-vessel fade completes before any hull can overhang the water block.
      if (vessel.visible) assert.ok(Math.abs(vessel.x) + 5.2 <= 23);
    }
    for (const person of state.walkers) {
      assert.ok(Math.abs(person.x) <= 13);
      assert.ok(person.z >= -5 && person.z <= -1.8);
      near(person.y, 1.28);
    }
  }
});

test('concourse walkers stay behind the jetbridge side walls and front glazing', () => {
  for (let i = 0; i < 720; i++) {
    for (const walker of stateAt(i / 10).walkers) {
      assert.ok(walker.z <= -3.5, 'walker crosses the jetbridge side wall');
      assert.ok(walker.z >= -4.8, 'walker enters the baggage and seating zone');
    }
  }
});

test('vessel coordinate resets occur only fully invisible outside the diorama', () => {
  const dt = .01;
  for (const key of ['ferry', 'passing']) {
    let resets = 0;
    for (let i = 0; i < 14400; i++) {
      const a = stateAt(i * dt)[key];
      const b = stateAt((i + 1) * dt)[key];
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      if (distance > 1) {
        resets++;
        assert.equal(a.visible, false); assert.equal(b.visible, false);
        assert.ok(Math.abs(a.x) - 5.2 > 23);
        assert.ok(Math.abs(b.x) - 5.2 > 23);
      }
      if (a.visible || b.visible) {
        assert.ok(distance < .08, `${key} visible jump at ${i * dt}`);
        assert.ok(Math.abs(a.opacity - b.opacity) < .04);
      }
    }
    assert.ok(resets >= 1);
  }
});

// Canvas is only a label rasterizer here; all geometry and scene transforms are real Three.js.
function canvasDocument() {
  return { createElement: () => ({ width: 1, height: 1, getContext: () => ({
    fillRect() {}, fillText() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  }) }) };
}

test('harbour builder owns its scene, preserves update contract, and stays inside the miniature mesh budget', async () => {
  const module = await import('../src/harbour.js').catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND') return {};
    throw error;
  });
  assert.equal(typeof module.buildHarbour, 'function', 'buildHarbour must be implemented');
  const previousDocument = globalThis.document;
  globalThis.document = canvasDocument();
  try {
    const parent = new T.Group();
    const harbour = module.buildHarbour(parent);
    assert.ok(parent.children.length > 0);
    let meshes = 0, lights = 0;
    parent.traverse(object => { if (object.isMesh) meshes++; if (object.isLight) lights++; });
    assert.ok(meshes < 150, `${meshes} meshes exceed the draw-call target`);
    assert.ok(lights > 0 && lights <= 6);
    // Probe the actual batched floor triangles below the clear concourse.
    let fixed, floor = -Infinity;
    parent.traverse(object => { if (object.name === 'harbour-static') fixed = object; });
    fixed.traverse(object => {
      if (!object.isMesh || object.geometry.index) return;
      const p = object.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 9) {
        if (p[i + 1] > 1.5 || Math.abs(p[i + 1] - p[i + 4]) > .0001 || Math.abs(p[i + 1] - p[i + 7]) > .0001) continue;
        const points = [[p[i], p[i + 2]], [p[i + 3], p[i + 5]], [p[i + 6], p[i + 8]]];
        const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(cross(...points)) < .00001) continue;
        const sides = points.map((a, j) => cross(a, points[(j + 1) % 3], [0, -4.6]));
        if (sides.every(n => n >= 0) || sides.every(n => n <= 0)) floor = Math.max(floor, p[i + 1]);
      }
    });
    near(floor, stateAt(0).walkers[0].y, .0001);
    for (const time of [0, 8, 16, 20, 30, 41, 47, 53, 58, 63, 71.99, 72]) {
      const result = harbour.update(time);
      const state = stateAt(time);
      assert.deepEqual(result, {
        primary: state.primary, secondary: state.secondary, progress: state.progress,
        traffic: null, activity: state.activity,
      });
      parent.updateMatrixWorld(true);
      parent.traverseVisible(object => {
        if (!object.isMesh) return;
        if (object.isInstancedMesh) object.computeBoundingBox();
        const bounds = new T.Box3().setFromObject(object, true);
        for (const value of [...bounds.min.toArray(), ...bounds.max.toArray()]) assert.ok(Number.isFinite(value));
        assert.ok(bounds.min.x >= -23.001 && bounds.max.x <= 23.001, `${object.name}: X bounds ${bounds.min.x}, ${bounds.max.x}`);
        assert.ok(bounds.min.z >= -16.001 && bounds.max.z <= 16.001, `${object.name}: Z bounds ${bounds.min.z}, ${bounds.max.z}`);
        assert.ok(bounds.min.y >= -4.001, `${object.name}: below base ${bounds.min.y}`);
      });
    }
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
