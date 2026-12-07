import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

// Optional imports make the first red run report the missing feature explicitly.
let motion, sceneModule;
try { motion = await import('../src/airport-motion.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
try { sceneModule = await import('../src/airport.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
function state(t) {
  assert.equal(typeof motion?.airportState, 'function', 'airportState must be implemented');
  return motion.airportState(t);
}
function near(a, b, tolerance = 1e-8) {
  assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tolerance, `${a} != ${b}`);
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const angleDifference = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Catches unwrapped clocks, including reverse scrubbing and multiple loops.
test('airport motion is periodic over 72 seconds including negative time', () => {
  for (const t of [-151.25, -72, -1, 0, 9.5, 21.3, 40, 62.9, 71.999]) {
    const a = state(t), b = state(t + 72);
    for (const key of ['x', 'y', 'z', 'heading', 'pitch', 'gear', 'progress']) near(a[key], b[key]);
    for (const key of ['phase', 'visible', 'boarding']) assert.equal(a[key], b[key]);
  }
});

// Catches undefined orientation at zero speed and invalid interpolator output.
test('all sampled positions and aircraft orientations remain finite', () => {
  for (let t = -72; t <= 144; t += .125) {
    const s = state(t);
    for (const key of ['x', 'y', 'z', 'heading', 'pitch', 'gear', 'progress']) assert.ok(Number.isFinite(s[key]), `${key} at ${t}`);
    assert.ok(s.gear >= 0 && s.gear <= 1);
    assert.ok(s.progress >= 0 && s.progress <= 1);
    assert.ok(s.y >= 1.3 - 1e-8);
  }
});

// Catches creeping gates, a boarding phase on the runway, or no boarding interval.
test('boarding is stationary at the apron with unchanged heading', () => {
  const start = state(38);
  assert.equal(start.phase, 'boarding');
  near(start.x, 0); near(start.z, -3); near(start.y, 1.3);
  for (let t = 38; t < 48; t += .1) {
    const s = state(t);
    assert.equal(s.boarding, true);
    near(distance(start, s), 0);
    near(angleDifference(start.heading, s.heading), 0);
    near(s.gear, 1);
    assert.equal(s.visible, true);
  }
  for (const t of [10, 20, 28, 37.9, 48, 55, 66]) assert.equal(state(t).boarding, false);
});

// Catches water-level landings and a missing flare before touchdown.
test('landing descends to sea runway deck with wheels exactly on its surface', () => {
  assert.ok(state(3).y > state(7).y);
  assert.ok(state(7).y > state(9.9).y);
  const touchdown = state(10);
  near(touchdown.x, -14); near(touchdown.z, 8); near(touchdown.y - .7, .6);
  near(touchdown.pitch, 0); near(touchdown.gear, 1);
  for (let t = 10; t < 20; t += .2) { near(state(t).y, 1.3); near(state(t).z, 8); }
  assert.ok(state(11).x - state(10).x > state(19).x - state(18).x, 'rollout must slow down');
});

// Catches unsupported ground routes: wheels must be on apron, runway, or bridges.
test('ground route is supported and stays clear of the terminal', () => {
  for (let t = 10; t <= 66; t += .05) {
    const s = state(t);
    const runway = Math.abs(s.z - 8) <= 2.8 && Math.abs(s.x) <= 23;
    const apron = s.z >= -5.8 && s.z <= .6 && Math.abs(s.x) <= 22;
    const bridge = Math.abs(Math.abs(s.x) - 15) <= 3.3 && s.z >= 0 && s.z <= 8;
    assert.ok(runway || apron || bridge, `unsupported taxi at ${t}: ${s.x}, ${s.z}`);
    assert.ok(s.z >= -3.00001, 'moving aircraft never enters terminal footprint');
  }
});

// Catches positional teleports and instantaneous heading/pitch/gear changes.
test('visible phase boundaries have continuous position and orientation', () => {
  for (const t of [10, 20, 24, 28, 32, 38, 48, 54, 58, 61, 64, 66, 68]) {
    const a = state(t - .00001), b = state(t + .00001);
    assert.ok(distance(a, b) < .001, `position at ${t}`);
    assert.ok(Math.abs(angleDifference(a.heading, b.heading)) < .001, `heading at ${t}`);
    assert.ok(Math.abs(a.pitch - b.pitch) < .001, `pitch at ${t}`);
    assert.ok(Math.abs(a.gear - b.gear) < .001, `gear at ${t}`);
  }
  for (let t = 1; t < 71; t += .025) {
    const a = state(t), b = state(t + .001);
    if (a.visible && b.visible) {
      assert.ok(distance(a, b) < .03, `visible jump at ${t}`);
      assert.ok(Math.abs(angleDifference(a.heading, b.heading)) < .01, `visible turn at ${t}`);
    }
  }
});

test('heading follows the route tangent whenever the aircraft moves', () => {
  for (let t = 1; t < 71; t += .1) {
    const a = state(t), b = state(t + .0001);
    if (distance(a, b) < 1e-8) continue;
    const tangent = Math.atan2(b.x - a.x, b.z - a.z);
    assert.ok(Math.abs(angleDifference(a.heading, tangent)) < .005, `sliding sideways at ${t}`);
  }
});

// Catches airborne resets visible over the model and forgotten gear retraction.
test('departure climbs, retracts gear, and wraps only beyond the scene', () => {
  near(state(66).y, 1.3);
  assert.ok(state(67).y > state(66).y);
  assert.ok(state(68).y > state(67).y);
  assert.ok(state(70).y > state(68).y);
  assert.ok(state(70).gear < state(67).gear);
  const end = state(71.9999), start = state(0);
  assert.equal(end.visible, false); assert.equal(start.visible, false);
  assert.ok(end.x > 55 && start.x < -55);
  assert.ok(end.y > 10 && start.y > 10);
});

test('motion supplies Chinese activity and the loader status contract', () => {
  for (const t of [5, 12, 25, 42, 52, 65, 70]) {
    const s = state(t);
    for (const key of ['primary', 'secondary', 'activity']) assert.ok(/[\u3400-\u9fff]/u.test(s[key]), `${key} must be Chinese`);
    assert.equal(s.traffic, null);
  }
});

function withAirport(check) {
  const previousDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillRect() {}, fillText() {} }) }) };
  const parent = new T.Group();
  try {
    const airport = sceneModule.buildAirport(parent);
    check(parent, airport);
  } finally {
    parent.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}
function worldBounds(mesh) {
  const geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrixWorld); geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  geometry.dispose();
  return bounds;
}

test('all static airport geometry fits the requested island bounds above bottomY', () => {
  withAirport(parent => {
    parent.updateMatrixWorld(true);
    const statics = parent.children[0].children.find(o => o.name === 'airport-static');
    let bottom = Infinity;
    statics.traverse(o => {
      if (!o.isMesh) return;
      const { min, max } = worldBounds(o);
      assert.ok(min.x >= -25.001 && max.x <= 25.001);
      assert.ok(min.z >= -17.001 && max.z <= 17.001);
      assert.ok(min.y >= -4.001);
      bottom = Math.min(bottom, min.y);
    });
    near(bottom, -4, .001);
  });
});

test('boarding travellers enter and leave the jetbridge without sudden visible jumps', () => {
  withAirport((parent, airport) => {
    const bodies = parent.getObjectByName('airport-travellers').children[0];
    const before = new T.Matrix4(), after = new T.Matrix4();
    for (let t = 39.9; t < 46.1; t += .01) {
      airport.update(t);
      const poses = [];
      for (let i = 36; i < 42; i++) { bodies.getMatrixAt(i, before); poses.push(before.clone()); }
      airport.update(t + .001);
      for (let i = 36; i < 42; i++) {
        bodies.getMatrixAt(i, after); before.copy(poses[i - 36]);
        const scaleA = Math.hypot(...before.elements.slice(0, 3));
        const scaleB = Math.hypot(...after.elements.slice(0, 3));
        assert.ok(Math.abs(scaleA - scaleB) < .02, `passenger ${i} pops at ${t}`);
        if (scaleA > .05 && scaleB > .05) {
          const a = new T.Vector3().setFromMatrixPosition(before), b = new T.Vector3().setFromMatrixPosition(after);
          assert.ok(a.distanceTo(b) < .02, `passenger ${i} jumps along the bridge at ${t}`);
        }
      }
    }
  });
});

test('baggage vehicles never swing through the occupied terminal hall', () => {
  withAirport((parent, airport) => {
    const tugs = parent.children[0].children.filter(o => o.name.startsWith('baggage-tug-'));
    assert.equal(tugs.length, 2);
    for (let t = 0; t < 36; t += .25) {
      airport.update(t); parent.updateMatrixWorld(true);
      for (const tug of tugs) tug.traverse(o => {
        if (!o.isMesh) return;
        const { min, max } = worldBounds(o);
        const insideHall = min.x < 13.1 && max.x > -13.1 && min.z < -7 && max.z > -12.2 && max.y > .7;
        assert.equal(insideHall, false, `baggage enters terminal at ${t}`);
      });
    }
  });
});

// Only the canvas drawing endpoint is stubbed; real Three geometry and batching run.
test('builder owns its scene, batches static meshes, and updates without adding meshes', () => {
  assert.equal(typeof sceneModule?.buildAirport, 'function', 'buildAirport must be implemented');
  const previousDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillRect() {}, fillText() {} }) }) };
  try {
    const parent = new T.Group();
    const airport = sceneModule.buildAirport(parent);
    assert.equal(typeof airport.update, 'function');
    const meshes = [], lights = [];
    parent.traverse(o => { if (o.isMesh) meshes.push(o); if (o.isLight) lights.push(o); });
    assert.ok(meshes.length > 20 && meshes.length < 180, `mesh budget: ${meshes.length}`);
    assert.ok(lights.length > 0 && lights.length <= 8);
    for (const mesh of meshes) {
      mesh.geometry.computeBoundingBox();
      const bounds = mesh.geometry.boundingBox;
      for (const value of [...bounds.min.toArray(), ...bounds.max.toArray()]) assert.ok(Number.isFinite(value));
    }
    const count = meshes.length;
    for (const t of [0, 10, 22, 38, 45, 54, 67, 71.999, 72, -1]) {
      const result = airport.update(t);
      assert.equal(result.traffic, null);
      assert.ok(result.progress >= 0 && result.progress <= 1);
      assert.ok(/[\u3400-\u9fff]/u.test(result.primary));
      assert.ok(/[\u3400-\u9fff]/u.test(result.secondary));
      assert.ok(/[\u3400-\u9fff]/u.test(result.activity));
    }
    let after = 0; parent.traverse(o => { if (o.isMesh) after++; });
    assert.equal(after, count);
    parent.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
