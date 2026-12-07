import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOOP,
  mod,
  smooth,
  trainState,
  trafficState,
  streetCarX,
  pathPosition,
  shouldAutoOrbit,
} from '../src/timeline.js';

function near(actual, expected, epsilon = 1e-9) {
  assert.ok(Number.isFinite(actual), `Expected finite value, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= epsilon,
    `Expected ${actual} to be within ${epsilon} of ${expected}`);
}

const rectangle = [[0, 1, 0], [6, 1, 0], [6, 1, 2], [0, 1, 2]];

test('mod wraps negative time and exact multiples into a positive cycle', () => {
  assert.equal(LOOP, 72);
  for (const [t, n, expected] of [
    [-1, 36, 35], [-73, 72, 71], [73, 72, 1],
    [-72, 72, 0], [0, 36, 0], [36, 36, 0], [-0.25, 1, 0.75],
  ]) {
    assert.equal(mod(t, n), expected);
  }
});

test('smooth clamps its input and follows cubic smoothstep', () => {
  for (const [t, expected] of [
    [-10, 0], [0, 0], [0.25, 0.15625], [0.5, 0.5],
    [0.75, 0.84375], [1, 1], [10, 1],
  ]) {
    near(smooth(t), expected);
  }
});

test('train follows every arrival, door, departure and tunnel boundary', () => {
  for (const [t, x, doors, phase] of [
    [0, -46, 0, 'approaching'],
    [7, 0, 0, 'arrived'], [7.5, 0, 0, 'arrived'],
    [8, 0, 0, 'boarding'], [8.5, 0, 0.5, 'boarding'],
    [9, 0, 1, 'boarding'], [15.999, 0, 1, 'boarding'],
    [16, 0, 1, 'boarding'], [16.5, 0, 0.5, 'boarding'],
    [17, 0, 0, 'arrived'], [18.999, 0, 0, 'arrived'],
    [19, 0, 0, 'departing'], [27, 46, 0, 'tunnel'],
    [35.999, 46, 0, 'tunnel'], [36, -46, 0, 'approaching'],
  ]) {
    const state = trainState(t);
    near(state.x, x);
    near(state.doors, doors);
    assert.equal(state.phase, phase, `phase at ${t}`);
  }
});

test('train decelerates toward the platform and accelerates away', () => {
  near(trainState(0).x, -46);
  const approachSteps = Array.from({ length: 7 }, (_, i) =>
    trainState(i + 1).x - trainState(i).x);
  const departureSteps = Array.from({ length: 8 }, (_, i) =>
    trainState(20 + i).x - trainState(19 + i).x);
  for (let i = 0; i < approachSteps.length; i++) {
    assert.ok(approachSteps[i] > 0);
    if (i) assert.ok(approachSteps[i] < approachSteps[i - 1]);
  }
  for (let i = 0; i < departureSteps.length; i++) {
    assert.ok(departureSteps[i] > 0);
    if (i) assert.ok(departureSteps[i] > departureSteps[i - 1]);
  }
  assert.ok(Math.abs(trainState(7 - 0.001).x) < 0.0001);
  assert.ok(trainState(19 + 0.001).x < 0.0001);
});

test('train doors can open only while stopped, throughout both loop halves', () => {
  for (const offset of [0, 18, -5.25]) {
    for (let frame = -1440; frame < 2880; frame++) {
      const t = frame / 40;
      const state = trainState(t, offset);
      assert.ok(state.doors >= 0 && state.doors <= 1);
      if (state.doors > 0) {
        near(state.x, 0);
        near(trainState(t + 0.001, offset).x, 0);
      }
      if (state.phase === 'approaching' || state.phase === 'departing') {
        assert.equal(state.doors, 0);
      }
    }
  }
});

test('train resets only with the entire 24-unit train outside the scene', () => {
  near(trainState(0).x, -46);
  let resets = 0;
  for (let frame = 1; frame <= 8640; frame++) {
    const before = trainState((frame - 1) / 120).x;
    const after = trainState(frame / 120).x;
    if (after < before) {
      resets++;
      assert.ok(Math.abs(before) - 12 > 17);
      assert.ok(Math.abs(after) - 12 > 17);
    } else {
      assert.ok(after - before < 0.2, 'No visible positional jump');
    }
  }
  assert.equal(resets, 2);
});

test('train offset is added to time and progress is normalized cycle time', () => {
  near(trainState(18).progress, 0.5);
  near(trainState(-9).progress, 0.75);
  near(trainState(36).progress, 0);
  near(trainState(0, 8.5).doors, 0.5);
  for (const t of [-100, -36.125, 0, 8.5, 16.5, 26.875, 71]) {
    assert.deepEqual(trainState(t, 18), trainState(t + 18));
    assert.deepEqual(trainState(t), trainState(t + 36));
    assert.deepEqual(trainState(t), trainState(t + LOOP));
  }
});

test('traffic signal boundaries reserve pedestrian green inside vehicle red', () => {
  for (const [t, vehicles, pedestrians, phase] of [
    [0, 'green', false, 0], [13.999, 'green', false, 13.999],
    [14, 'amber', false, 14], [16.999, 'amber', false, 16.999],
    [17, 'red', false, 17], [19.999, 'red', false, 19.999],
    [20, 'red', true, 20], [30.999, 'red', true, 30.999],
    [31, 'red', false, 31], [35.999, 'red', false, 35.999],
    [36, 'green', false, 0], [-6, 'red', true, 30],
  ]) {
    const state = trafficState(t);
    assert.equal(state.vehicles, vehicles, `vehicle signal at ${t}`);
    assert.equal(state.pedestrians, pedestrians, `walk signal at ${t}`);
    near(state.phase, phase);
  }
});

test('traffic repeats every 36 seconds including negative times', () => {
  assert.equal(trafficState(24).pedestrians, true);
  for (let t = -72; t < 72; t += 0.125) {
    assert.deepEqual(trafficState(t), trafficState(t + 36));
    assert.deepEqual(trafficState(t), trafficState(t + LOOP));
    if (trafficState(t).pedestrians) {
      assert.equal(trafficState(t).vehicles, 'red');
    }
  }
});

test('cars wait on the correct side of the crosswalk with 4.3-unit queues', () => {
  for (const t of [0, 17, 18, 20, 30.999, 31, 35.999]) {
    for (let index = 0; index < 8; index++) {
      near(streetCarX(t, index, 1), -2.2 - index * 4.3);
      near(streetCarX(t, index, -1), 6.2 + index * 4.3);
    }
  }
  near(streetCarX(0), -2.2);
});

test('cars approach their stop line before red without overshooting', () => {
  for (const direction of [1, -1]) {
    for (let index = 0; index < 5; index++) {
      const stop = direction > 0 ? -2.2 - index * 4.3 : 6.2 + index * 4.3;
      const before = streetCarX(15, index, direction);
      const later = streetCarX(16, index, direction);
      assert.ok((later - before) * direction > 0);
      assert.ok((stop - later) * direction > 0);
      near(streetCarX(17, index, direction), stop);
    }
  }
});

test('green releases queued cars in index order and actually crosses the road', () => {
  assert.ok(streetCarX(1, 0) > -2.2);
  near(streetCarX(1, 1), -6.5);
  near(streetCarX(1, 2), -10.8);
  for (const direction of [1, -1]) {
    for (let index = 0; index < 8; index++) {
      let crossed = false;
      for (let frame = 0; frame < 1680; frame++) {
        const x = streetCarX(frame / 120, index, direction);
        if (x >= 0 && x <= 4) crossed = true;
      }
      assert.ok(crossed, `car ${index}, direction ${direction} crosses on green`);
    }
  }
});

test('no car occupies or moves across the crosswalk during pedestrian green', () => {
  assert.equal(trafficState(20).pedestrians, true);
  for (const direction of [1, -1]) {
    for (const index of [0, 1, 2, 3, 4, 7, 12, 50]) {
      for (let frame = -8640; frame < 8640; frame++) {
        const t = frame / 120;
        if (!trafficState(t).pedestrians) continue;
        const x = streetCarX(t, index, direction);
        assert.ok(x < 0 || x > 4, `crosswalk occupied at ${t}, ${index}, ${direction}`);
        near(streetCarX(t + 0.001, index, direction), x);
      }
    }
  }
});

test('cars teleport only beyond both scene edges, never at the cycle seam', () => {
  for (const direction of [1, -1]) {
    for (let index = 0; index < 5; index++) {
      let resets = 0;
      near(streetCarX(0, index, direction), streetCarX(36, index, direction));
      for (let frame = 1; frame <= 8640; frame++) {
        const before = streetCarX((frame - 1) / 120, index, direction);
        const after = streetCarX(frame / 120, index, direction);
        const step = (after - before) * direction;
        if (step < -1e-9) {
          resets++;
          assert.ok(Math.abs(before) > 22, `visible departure: ${before}`);
          assert.ok(Math.abs(after) > 22, `visible reappearance: ${after}`);
        } else {
          assert.ok(step < 1, 'No forward teleport through the scene');
        }
      }
      assert.equal(resets, 2);
    }
  }
});

test('cars are deterministic, periodic and mirrored around the crosswalk center', () => {
  near(streetCarX(0), -2.2);
  for (let t = -72; t <= 72; t += 0.125) {
    for (const index of [0, 1, 4, 8, 20]) {
      for (const direction of [1, -1]) {
        const x = streetCarX(t, index, direction);
        near(streetCarX(t + 36, index, direction), x);
        near(streetCarX(t + LOOP, index, direction), x);
        near(streetCarX(t, index, direction), x);
      }
      near(streetCarX(t, index, -1), 4 - streetCarX(t, index, 1));
    }
  }
});

test('paths interpolate by arc length rather than by vertex count', () => {
  const state = pathPosition(rectangle, 0.125);
  near(state.x, 2);
  near(state.y, 1);
  near(state.z, 0);
  near(state.angle, Math.PI / 2);
  const corner = pathPosition(rectangle, 0.375);
  near(corner.x, 6);
  near(corner.z, 0);
  near(corner.angle, 0);
});

test('path angle is Y-axis yaw for a passenger facing positive Z', () => {
  for (const [progress, angle] of [
    [0.125, Math.PI / 2], [0.4375, 0],
    [0.625, -Math.PI / 2], [0.9375, Math.PI],
  ]) {
    near(pathPosition(rectangle, progress).angle, angle);
  }
});

test('paths implicitly close and wrap positive or negative progress', () => {
  const start = { x: 0, y: 1, z: 0, angle: Math.PI / 2 };
  assert.deepEqual(pathPosition(rectangle, 0), start);
  assert.deepEqual(pathPosition(rectangle, 1), start);
  assert.deepEqual(pathPosition(rectangle, -1), start);
  assert.deepEqual(pathPosition(rectangle, -0.0625),
    { x: 0, y: 1, z: 1, angle: Math.PI });
  for (const p of [-2.875, -0.25, 0, 0.125, 0.375, 0.875, 3.5]) {
    assert.deepEqual(pathPosition(rectangle, p), pathPosition(rectangle, p + 1));
    assert.deepEqual(pathPosition([...rectangle, rectangle[0]], p),
      pathPosition(rectangle, p));
  }
  const end = pathPosition(rectangle, 1 - 1e-6);
  near(end.x, 0);
  near(end.z, 0, 0.0001);
});

test('path distance includes elevation and never mutates input points', () => {
  const points = Object.freeze([
    Object.freeze([0, 0, 0]), Object.freeze([0, 3, 4]),
  ]);
  const state = pathPosition(points, 0.25);
  assert.deepEqual(state, { x: 0, y: 1.5, z: 2, angle: 0 });
});

test('paths handle empty, singleton and duplicate points without NaN', () => {
  assert.deepEqual(pathPosition([], 0.5), { x: 0, y: 0, z: 0, angle: 0 });
  for (const points of [[[2, 3, 4]], [[2, 3, 4], [2, 3, 4]]]) {
    assert.deepEqual(pathPosition(points, -2.5), { x: 2, y: 3, z: 4, angle: 0 });
  }
  const duplicate = [rectangle[0], ...rectangle, rectangle[3]];
  for (const p of [0, 0.125, 0.375, 0.875, 1]) {
    assert.deepEqual(pathPosition(duplicate, p), pathPosition(rectangle, p));
  }
});

test('auto orbit resumes at 4500ms idle but not during an interaction', () => {
  assert.equal(shouldAutoOrbit(5499, 1000, true), false);
  assert.equal(shouldAutoOrbit(5500, 1000, true), true);
  assert.equal(shouldAutoOrbit(10000, 1000, true, true), false);
  assert.equal(shouldAutoOrbit(10000, 1000, false), false);
  assert.equal(shouldAutoOrbit(10000, 1000, false, true), false);
  assert.equal(shouldAutoOrbit(12000, 12000, true), false);
  assert.equal(shouldAutoOrbit(16499, 12000, true), false);
  assert.equal(shouldAutoOrbit(16500, 12000, true, false), true);
  assert.equal(shouldAutoOrbit(100, 1000, true), false);
});
