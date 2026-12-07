import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildPeople } from '../src/people.js';

function fixture() {
  const world = new T.Group();
  const steps = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 30);
  const city = { escalators: [{ top: [-7.4, 1.92, 1.6], bottom: [.5, -2.43, 1.6], steps, reverse: false }], turnstiles: [] };
  return { world, steps, people: buildPeople(world, city) };
}
function position(mesh, index) {
  const matrix = new T.Matrix4(); mesh.getMatrixAt(index, matrix);
  return new T.Vector3().setFromMatrixPosition(matrix);
}

test('all passenger and escalator poses agree at the 72-second loop seam', () => {
  const { world, people, steps } = fixture();
  for (const t of [0, 8.5, 14.5, 22.5, 30.5, 35.999]) {
    people.update(t);
    const before = [...world.children, steps].map(mesh => mesh.instanceMatrix.array.slice());
    people.update(t + 72);
    [...world.children, steps].forEach((mesh, i) => {
      for (let j = 0; j < before[i].length; j++) assert.ok(Math.abs(before[i][j] - mesh.instanceMatrix.array[j]) < .0001);
    });
  }
});

test('boarding passengers do not pop into existence at the train-cycle seam', () => {
  const { world, people } = fixture();
  people.update(35.999);
  const before = world.children[0].instanceMatrix.array.slice(72 * 16, 73 * 16);
  people.update(.001);
  const after = world.children[0].instanceMatrix.array.slice(72 * 16, 73 * 16);
  for (let i = 0; i < 16; i++) assert.ok(Math.abs(before[i] - after[i]) < .02, 'visible jump at the cycle boundary');
});

test('passengers ride at the same speed as the escalator steps', () => {
  const { world, people, steps } = fixture();
  let samples = 0;
  for (let t = 0; t < 72; t += .5) {
    people.update(t);
    const body = position(world.children[0], 0), tread = position(steps, 10);
    if (Math.abs(body.z - 1.6) > .01 || body.x < -6.8 || body.x > -.2 || body.y > 2) continue;
    people.update(t + .01);
    const nextBody = position(world.children[0], 0), nextTread = position(steps, 10);
    if (Math.abs(nextTread.x - tread.x) > 1) continue;
    assert.ok(Math.abs((nextBody.x - body.x) - (nextTread.x - tread.x)) < .0001,
      `passenger slides relative to tread at ${t}s`);
    samples++;
  }
  assert.ok(samples > 3, 'exercise actual escalator travel');
});
