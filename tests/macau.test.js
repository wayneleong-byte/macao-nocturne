import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildTransit } from '../src/transit.js';

const context = new Proxy({ createRadialGradient: () => ({ addColorStop() {} }) }, { get: (target, key) => target[key] ?? (() => {}) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
const transit = buildTransit(new T.Group());
const colours = group => {
  const result = new Set();
  group.traverse(o => { if (o.isMesh) result.add(o.material.color.getHexString()); });
  return result;
};

test('Macau light rail has two coaches with four aligned doorways per side', () => {
  assert.equal(transit.primary.doors.length, 16);
  const centres = transit.primary.doors.filter(d => d.side === 1 && d.dir === 1).map(d => d.base - .29);
  const expected = [-5.375, -2.275, 2.275, 5.375];
  centres.forEach((x, i) => assert.ok(Math.abs(x - expected[i]) < .00001));
});

test('Ocean Cruiser miniature uses aquatic white, deep blue and orange accents', () => {
  const palette = colours(transit.primary.train);
  for (const colour of ['e6ece9', '164e86', 'e7a14b']) assert.ok(palette.has(colour), `missing ${colour}`);
});

test('ordinary Macau taxis have black bodies and cream roofs', () => {
  for (const index of [0, 4]) {
    const palette = colours(transit.cars[index].g);
    assert.ok(palette.has('171d20'), 'black body');
    assert.ok(palette.has('efe2bb'), 'cream roof');
  }
});

test('street vehicles use the left-hand lane in each direction', () => {
  for (const car of transit.cars) assert.equal(car.direction > 0 ? car.g.position.z < 1.05 : car.g.position.z > 1.05, true);
});
