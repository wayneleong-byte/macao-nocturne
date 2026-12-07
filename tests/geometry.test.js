import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { box, batch } from '../src/geometry.js';

test('batches rounded and sharp procedural parts without losing either shape', () => {
  const group = new T.Group();
  const material = new T.MeshStandardMaterial();
  box(group, material, -2, 0, 0, 2, 2, 2);
  box(group, material, 2, 0, 0, 2, 2, 2, .1);
  assert.doesNotThrow(() => batch(group));
  assert.equal(group.children.length, 1);
  const geometry = group.children[0].geometry;
  geometry.computeBoundingBox();
  assert.ok(Math.abs(geometry.boundingBox.min.x + 3) < .001);
  assert.ok(Math.abs(geometry.boundingBox.max.x - 3) < .001);
});

test('batching nested static parts preserves their group-relative placement', () => {
  const root = new T.Group(); root.position.set(100, 20, 5);
  const nested = new T.Group(); nested.position.set(3, 4, 5); root.add(nested);
  box(nested, new T.MeshStandardMaterial(), 1, 0, 0, 2, 2, 2);
  batch(root);
  const mesh = root.children.find(child => child.isMesh);
  mesh.geometry.computeBoundingBox();
  assert.deepEqual(mesh.geometry.boundingBox.min.toArray(), [3, 3, 4]);
  assert.deepEqual(mesh.geometry.boundingBox.max.toArray(), [5, 5, 6]);
});

test('batching a level leaves moving turnstiles independent', () => {
  const group = new T.Group();
  const material = new T.MeshStandardMaterial();
  box(group, material, 0, 0, 0, 1, 1, 1);
  const rotor = box(group, material, 2, 0, 0, 1, 1, 1); rotor.userData.dynamic = true;
  batch(group);
  rotor.rotation.x = Math.PI;
  assert.equal(rotor.parent, group);
  assert.equal(group.children.length, 2);
  assert.equal(rotor.rotation.x, Math.PI);
});
