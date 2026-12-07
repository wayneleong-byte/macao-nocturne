import * as T from 'three';
import { buildLandmarks } from './landmarks.js';
import { box, cylinder, sphere, beam, tube, sign, glow, mat, surface, range, random, batch, rail } from './geometry.js';

export function buildCity(world) {
  const city = new T.Group(); world.add(city);
  const structure = new T.Group(), street = new T.Group(), concourse = new T.Group(), platform = new T.Group(), deep = new T.Group();
  city.add(structure, street, concourse, platform, deep);
  const concrete = surface('#727575', 'concrete', [4, 2]);
  const darkConcrete = surface('#414d50', 'concrete', [3, 2]);
  const tile = surface('#7e9190', 'tiles', [6, 3], .48);
  const soil = ['#48403a', '#635044', '#423e39', '#5a4940', '#363839'].map(c => surface(c, 'soil', [5, 1]));
  const edge = mat('#aaa99c', .65), steel = mat('#59666a', .32, .78), dark = mat('#192329', .6, .4);
  const warm = mat('#ffd3a0', .25, 0, '#ffc580', 3.1), cool = mat('#bdeaff', .2, 0, '#a6dfff', 2.8), yellow = mat('#b99653');
  const trim = mat('#bdb6a2', .7), black = mat('#202323', .7);

  box(structure, darkConcrete, 0, -9.9, 0, 34.4, .6, 22.4, .14);
  box(structure, steel, 0, -10.24, 0, 34.5, .1, 22.5);
  for (let layer = 0; layer < 8; layer++) {
    const y = -9.4 + layer * .68;
    box(structure, soil[layer % soil.length], -7.7, y, 0, 18.6, .7, 22);
    box(structure, soil[(layer + 1) % soil.length], 14.4, y, 0, 5.2, .7, 22);
    box(structure, soil[layer % soil.length], 6.2, y, -9.8, 9.3, .7, 2.4);
  }
  for (let side of [-1, 1]) {
    for (let layer = 0; layer < 12; layer++) {
      const y = -4 + layer * .82;
      box(structure, soil[layer % soil.length], side * 16.6, y, -1.8, .8, .84, 17.8);
    }
    box(structure, concrete, side * 16.05, .9, -1.7, .28, 9.5, 17.7);
    box(structure, concrete, side * 16.6, -3.1, 8.7, 1.35, 1.05, 4.6);
  }
  box(structure, darkConcrete, 0, .65, -10.2, 33, 10, .9);
  for (let i = 0; i < 330; i++) {
    const x = range(-17, 17); if (x > 1.6 && x < 11.8) continue;
    const rock = sphere(structure, soil[i % soil.length], x, range(-9.4, -4.8), 11.02, range(.03, .17), range(1, 3), .4, .25);
    rock.rotation.z = range(-.5, .5);
  }
  for (const y of [-8.8, -7.5, -6.2]) {
    tube(structure, mat('#252c2c', .9), [[-17, y, 11.035], [-11, y + .12, 11.04], [-6, y - .08, 11.05], [1.55, y + .16, 11.04]], .025);
  }
  box(street, concrete, 0, 5.75, -2.8, 34, .55, 14.4);
  box(street, concrete, 5.3, 5.75, 7.4, 23.4, .55, 6);
  box(street, concrete, -15.6, 5.75, 7.4, 2.8, .55, 6);
  box(street, concrete, -10.3, 5.75, 10.05, 7.8, .55, .7);
  box(street, edge, 0, 5.53, 10.38, 34.1, .12, .11);
  box(street, mat('#9c9180'), 0, 5.31, 10.33, 34, .06, .1);

  const asphalt = surface('#202c31', 'concrete', [10, 3], .29, .3);
  box(street, asphalt, 0, 6.04, 1.05, 34, .09, 6.7);
  const pavement = surface('#a8aa99', 'calcada', [8, 2], .62);
  box(street, pavement, 0, 6.13, -3.3, 34, .23, 2);
  box(street, pavement, 5.3, 6.13, 7.35, 23.4, .23, 5.7);
  box(street, pavement, -15.6, 6.13, 7.35, 2.8, .23, 5.7);
  box(street, pavement, -10.3, 6.13, 10.0, 7.8, .23, .7);
  for (const z of [-2.29, 4.41]) {
    box(street, trim, 0, 6.2, z, 34, .18, .15);
    for (let x = -16.8; x < 17; x += 1.15) box(street, mat('#555e59'), x, 6.3, z, .018, .015, .16);
  }
  for (let x = -16; x < 17; x += 2) { if (x > -.4 && x < 4.1) continue; box(street, mat('#e1dcb6', .8), x, 6.094, 1.05, 1, .012, .055); }
  for (let z = -1.8; z < 4.2; z += .7) box(street, mat('#dedcc4'), 1.6, 6.1, z, 3.1, .015, .36);
  for (const [x, z] of [[-.6, -.6], [3.9, 2.7]]) box(street, mat('#c6caba'), x, 6.1, z, .16, .02, 2.7);
  for (let x = -15; x < 15; x += 5) {
    for (const z of [-2.05, 4.12]) { box(street, dark, x, 6.1, z, .9, .018, .24); for (let k = 0; k < 9; k++) box(street, steel, x - .4 + k * .1, 6.12, z, .025, .01, .22); }
  }
  for (const x of [-9, 10]) { const m = cylinder(street, steel, x, 6.102, 1.8, .36, .016, 24); for (let i = 0; i < 4; i++) box(street, dark, x - .22 + i * .14, 6.115, 1.8, .035, .015, .42); }
  for (let i = 0; i < 60; i++) { const x = range(-16, 16), z = range(-2.1, 4.3); const m = glow(street, i % 3 ? '#d8ae71' : '#8ecbd7', x, 6.102, z, range(.04, .15), range(.3, 1.2), .08); m.rotation.z = .2; }

  buildLandmarks(street);
  const buildingSpecs = [
    [-5.95, 6.5, 8.8, '#d6b46b', '澳門餅家 · PASTELARIA', '#eadbb0'],
    [.9, 6.3, 6.5, '#93b7a4', '葡式咖啡 · CAFÉ', '#efe3bf']
  ];
  for (const [x, w, h, color, shop, shopColor] of buildingSpecs) {
    const brick = surface(color, 'concrete', [w / 4, h / 4]);
    const z = -7, d = 5.7;
    box(street, brick, x, 6.25 + h / 2, z, w, h, d);
    for (const y of [6.4, 8.65, 6.25 + h]) box(street, trim, x, y, z, w + .18, .16, d + .17);
    for (const side of [-1, 1]) {
      const roof = box(street, mat('#a9694b', .9), x, 6.6 + h, z + side * 1.38, w + .3, .16, 2.95);
      roof.rotation.x = side * .19;
    }
    for (let xx = x - w / 2; xx <= x + w / 2; xx += .22) {
      for (const side of [-1, 1]) beam(street, mat('#c18054', .8), [xx, 6.88 + h, z], [xx, 6.33 + h, z + side * 2.92], .028);
    }
    for (const zz of [z - d / 2, z + d / 2]) box(street, brick, x, 6.6 + h, zz, w + .12, .58, .2);
    for (const xx of [x - w / 2, x + w / 2]) box(street, brick, xx, 6.6 + h, z, .18, .58, d);
    for (let y = 9.3; y < 6 + h - .6; y += 2) {
      for (let xx = x - w / 2 + .7; xx < x + w / 2 - .4; xx += 1.23) {
        box(street, trim, xx, y, z + d / 2 + .075, .89, 1.33, .15);
        const lit = random() > .29;
        const window = lit ? mat('#b7a483', .2, .2, ['#ffd08c', '#b3d1d0', '#eac595'][Math.floor(random() * 3)], .45 + Math.floor(random() * 4) * .2) : mat('#172a32', .22, .45);
        box(street, window, xx, y, z + d / 2 + .16, .71, 1.14, .025);
        box(street, dark, xx, y, z + d / 2 + .19, .035, 1.18, .025);
        box(street, dark, xx, y - .1, z + d / 2 + .19, .74, .036, .025);
        box(street, trim, xx, y - .72, z + d / 2 + .23, 1, .12, .38);
        for (const side of [-1, 1]) {
          box(street, mat('#2d5d50'), xx + side * .48, y, z + d / 2 + .19, .2, 1.18, .055);
          for (let slat = 0; slat < 7; slat++) box(street, mat('#507966'), xx + side * .48, y - .47 + slat * .15, z + d / 2 + .226, .18, .025, .02);
        }
        if (lit && random() > .65) box(street, mat('#8a7c64', .8, 0, '#ad8c59', .2), xx + .17, y, z + d / 2 + .18, .25, 1.1, .02);
        if (random() > .75) { box(street, mat('#8c9690', .6, .2), xx, y - .9, z + d / 2 + .38, .6, .36, .38); for (let j = 0; j < 4; j++) box(street, dark, xx - .21 + .14 * j, y - .9, z + d / 2 + .58, .07, .24, .015); }
      }
      for (const side of [-1, 1]) for (let zz = -8.9; zz < -4.7; zz += 1.45) {
        const pane = box(street, random() > .5 ? mat('#bca97f', .23, .2, '#e2b87c', .75) : mat('#1b3039', .2, .45), x + side * (w / 2 + .017), y, zz, .035, 1.08, .75);
        box(street, trim, pane.position.x, y - .6, zz, .25, .1, .88);
      }
    }
    box(street, dark, x, 7.35, -4.1, w - .38, 2, .2);
    for (let xx = x - w / 2 + .5; xx < x + w / 2 - .3; xx += .98) {
      box(street, mat('#b89c66', .24, .2, '#ffca7e', 1.2), xx, 7.25, -3.96, .84, 1.5, .06);
      box(street, dark, xx + .44, 7.25, -3.84, .075, 1.65, .13);
      box(street, mat('#403b2b'), xx, 6.71, -3.88, .65, .35, .06);
      box(street, mat('#edce9b', .3, 0, '#d6a35b', .6), xx, 7.76, -3.87, .6, .055, .08);
    }
    sign(street, shop, x, 8.26, -3.77, w - .5, .58, { bg: '#202a2a', color: shopColor, glow: .8 });
    box(street, dark, x, 8.22, -3.9, w - .25, .79, .21);
    const awning = box(street, mat(shopColor, .82), x, 7.98, -3.52, w - .25, .12, .93); awning.rotation.x = .15;
    for (let xx = x - w / 2 + .15; xx < x + w / 2; xx += .44) box(street, mat('#282e2b'), xx, 7.91, -3.08, .22, .2, .08);
    glow(street, '#ffb45f', x, 6.26, -3.0, w + 1, 4.5, .2);
    for (let i = 0; i < 3; i++) {
      const xx = x + range(-w * .3, w * .3), zz = range(-8.8, -5.4);
      box(street, mat('#71807e', .6, .4), xx, 6.6 + h, zz, .85, .58, 1.35);
      cylinder(street, dark, xx, 6.91 + h, zz, .32, .06, 16);
      for (let k = 0; k < 5; k++) box(street, steel, xx - .32 + k * .16, 6.93 + h, zz, .036, .02, .68);
    }
    if (h > 9) {
      const tankX = x + .8;
      for (const dx of [-.55, .55]) for (const dz of [-.55, .55]) beam(street, steel, [tankX + dx, h + 6.4, z + dz], [tankX + dx, h + 7.5, z + dz], .07);
      cylinder(street, mat('#796a51', .84), tankX, h + 8.2, z, .92, 1.75, 16);
      cylinder(street, dark, tankX, h + 9.1, z, 1.04, .26, 16, .1);
      for (const yy of [h + 7.65, h + 8.55]) cylinder(street, steel, tankX, yy, z, .95, .065, 16);
      beam(street, steel, [x - 1.7, h + 6.6, -8], [x - 1.7, h + 9.4, -8], .03);
      for (let k = 0; k < 3; k++) beam(street, steel, [x - 2.3, h + 8.3 + k * .35, -8], [x - 1.1, h + 8.3 + k * .35, -8], .025);
    }
    tube(street, mat('#353d3d', .6, .7), [[x - w / 2 + .18, 6.4, -3.95], [x - w / 2 + .18, 9, -3.95], [x - w / 2 + .12, 6.3 + h, -3.95]], .055);
  }
  sign(street, '澳門 · MACAU', -5.95, 9.0, -3.8, 2, .39, { bg: '#ece8d6', color: '#235483', glow: .12 });
  sign(street, '葡式街區', .9, 9.0, -3.8, 1.8, .39, { bg: '#ece8d6', color: '#235483', glow: .12 });

  const lampPositions = [[-15, 4.8], [-5.1, 4.8], [7, 4.8], [15.4, 4.8], [-10, -2.7], [5, -2.7]];
  for (const [x, z] of lampPositions) {
    cylinder(street, dark, x, 7.85, z, .062, 3.25, 10, .04); cylinder(street, dark, x, 6.35, z, .13, .24);
    const endz = z > 0 ? z - .75 : z + .75;
    tube(street, dark, [[x, 9.1, z], [x, 9.45, z], [x, 9.55, endz], [x, 9.4, endz]], .05);
    box(street, dark, x, 9.4, endz, .55, .13, .35, .045); box(street, warm, x, 9.315, endz, .42, .026, .27);
    glow(street, '#ffc17c', x, 6.11, endz, 5, 7, .25);
  }
  for (const [x, z] of [[-15.5, -3], [-2.8, -3], [9.7, 7.8], [14, 7.6], [3.2, 8.6]]) {
    box(street, mat('#737b73'), x, 6.41, z, 1.15, .3, 1.1, .1); box(street, soil[0], x, 6.6, z, .94, .05, .89);
    const bark = mat('#4e4638'), leaf = mat('#445944', .95); cylinder(street, bark, x, 7.3, z, .085, 1.4);
    for (let i = 0; i < 9; i++) { const xx = x + range(-.6, .6), yy = range(7.8, 8.75), zz = z + range(-.5, .5); beam(street, bark, [x, 7.65, z], [xx, yy, zz], .035); sphere(street, leaf, xx, yy, zz, range(.38, .63), 1, 1.1, 1); }
  }
  for (const [x, z] of [[-4.4, -3], [11.4, 7.5], [5.8, 7.3]]) {
    for (const dx of [-.65, .65]) box(street, dark, x + dx, 6.49, z, .1, .45, .65);
    for (let i = 0; i < 4; i++) box(street, mat('#927959'), x, 6.72, z - .24 + i * .15, 1.65, .07, .11);
    for (let i = 0; i < 3; i++) box(street, mat('#927959'), x, 6.95 + i * .12, z - .27, 1.65, .07, .065);
  }
  for (const x of [-14, 6, 15]) { cylinder(street, mat('#4a665e'), x, 6.67, 5.4, .22, .78, 12); cylinder(street, steel, x, 7.06, 5.4, .25, .07, 12); }
  for (const x of [-.2, 4]) for (const z of [-2.7, 4.8]) cylinder(street, steel, x, 6.56, z, .07, .65);
  // The entrance is an actual opening in the surface slab, not stairs through a solid floor.
  const entrance = { top: [-14, 6.26, 6.75], bottom: [-6.4, 1.92, 6.75] };
  for (let i = 0; i < 25; i++) { const u = i / 25; box(street, concrete, -14 + 7.6 * u, 6.23 - 4.34 * u - .11, 6.75, .32, .23, 2.1); box(street, edge, -14 + 7.6 * u + .12, 6.24 - 4.34 * u, 6.75, .04, .026, 2.1); }
  for (const z of [5.65, 7.85]) {
    beam(street, steel, [-14.1, 7.05, z], [-6.3, 2.7, z], .044);
    for (let i = 0; i < 9; i++) { const u = i / 8; beam(street, steel, [-14 + 7.6 * u, 6.25 - 4.34 * u, z], [-14 + 7.6 * u, 7.03 - 4.34 * u, z], .03); }
  }
  for (const z of [5.3, 8.25]) { box(street, concrete, -10.25, 6.38, z, 8.2, .32, .22); beam(street, steel, [-14.3, 7.1, z], [-6.15, 7.1, z], .04); for (let x = -14.3; x < -6; x += .7) beam(street, steel, [x, 6.4, z], [x, 7.1, z], .027); }
  for (const z of [5.4, 8.1]) beam(street, dark, [-14.45, 6.3, z], [-14.45, 8.15, z], .07);
  sign(street, '輕軌 LRT / 媽閣意象', -14.4, 8.03, 6.75, 2.5, .53, { bg: '#244440', color: '#d1e4d3', glow: .6, rotate: -Math.PI / 2 });
  sign(street, '輕軌', -14.5, 8.6, 8.15, .64, .66, { bg: '#507f70', color: '#ffffff', glow: .9 });
  box(street, dark, 8.7, 7.36, 5.6, 3.3, .1, 1.2); box(street, mat('#405555', .25, .6), 8.7, 8.35, 5.65, 3.6, .12, 1.6);
  for (const x of [7.1, 10.3]) beam(street, steel, [x, 6.3, 5.2], [x, 8.34, 5.2], .035);
  sign(street, '巴士站  AUTOCARROS', 8.7, 8.13, 6.0, 2.5, .28, { color: '#d5c79c', glow: .5 });

  for (const [x, z, w, d] of [[0, -4.55, 32, 10.9], [0, 4.65, 32, 1.5], [-12.05, 2.4, 7.9, 3], [8.6, 2.4, 14.8, 3]]) {
    box(concourse, concrete, x, 1.62, z, w, .48, d);
    box(concourse, tile, x, 1.88, z, w, .07, d);
  }
  box(concourse, concrete, -4.8, 1.64, 6.55, 7.8, .5, 2.5);
  box(concourse, tile, -4.8, 1.91, 6.55, 7.8, .035, 2.5);
  box(concourse, edge, 0, 1.4, 5.39, 32.3, .14, .2);
  box(concourse, tile, 0, 3.5, -6.65, 31.5, 3.25, .24);
  box(concourse, mat('#345d5b'), 0, 2.45, -6.49, 31.4, .42, .065);
  for (const x of [-12, -4, 4, 12]) { box(concourse, concrete, x, 3.72, -2, .5, 3.65, .65); box(concourse, mat('#294b4e'), x, 2.35, -2, .53, .8, .68); box(concourse, dark, x, 5.37, .1, .22, .13, 9.8); box(concourse, cool, x, 5.27, .1, .075, .04, 9.1); }
  sign(concourse, '媽閣意象  BARRA', -7.3, 4.02, -6.47, 5, .8, { color: '#dceeea', glow: .35 });
  sign(concourse, '輕軌月台  →       概念隧道  ↓', 5.4, 4.05, -6.47, 7.4, .62, { color: '#d4dcce', glow: .5 });
  for (let i = 0; i < 4; i++) {
    const x = 8.3 + i * 1.15;
    box(concourse, mat('#547e7c', .4, .4), x, 2.66, -5.8, .89, 1.5, .65, .06);
    box(concourse, mat('#253a41', .4), x, 2.91, -5.43, .65, .65, .03);
    sign(concourse, i % 2 ? 'TICKETS' : '售票', x, 3.09, -5.4, .58, .2, { bg: '#345456', color: '#a2ead8', glow: .8 });
    box(concourse, mat('#90cdd0', .25, 0, '#72b8c5', .8), x, 2.82, -5.39, .45, .25, .025);
    box(concourse, dark, x, 2.38, -5.42, .33, .05, .04);
  }
  const turnstiles = [];
  for (let i = 0; i < 6; i++) {
    const x = -4.8 + i * 1.3;
    box(concourse, steel, x, 2.4, -1.5, .36, .98, 1.14, .1);
    box(concourse, dark, x, 2.91, -1.38, .25, .04, .43);
    box(concourse, mat('#92d6aa', .3, 0, '#8ae6b1', 1.5), x, 2.94, -1.28, .12, .03, .12);
    const rotor = new T.Group(); rotor.position.set(x + .22, 2.46, -1.48); concourse.add(rotor);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; beam(rotor, steel, [0, 0, 0], [.38, Math.cos(a) * .29, Math.sin(a) * .29], .027); }
    batch(rotor); rotor.traverse(o => { o.userData.dynamic = true; }); turnstiles.push(rotor);
  }
  for (const x of [-11.3, 9.8]) { sign(concourse, '← 出口 EXIT     A / B ↓', x, 4.8, 3, 4, .49, { color: '#c8e0d9', glow: .55 }); beam(concourse, steel, [x - 1.5, 4.98, 3], [x - 1.5, 5.55, 3], .023); }
  for (const x of [-14, 14]) { box(concourse, mat('#912d25'), x, 2.6, -6.36, .45, 1.25, .12); sign(concourse, '+', x, 2.91, -6.28, .25, .28, { bg: '#912d25', color: '#dfc5b9' }); }

  box(platform, concrete, 0, -3.48, 0, 34, .6, 22);
  box(platform, darkConcrete, 0, -3.12, 7.3, 33.5, .13, 5.75);
  box(platform, tile, 0, -2.79, -1.3, 31.9, .69, 15);
  box(platform, concrete, 0, -2.73, 6.18, 32, .6, .17);
  box(platform, yellow, 0, -2.427, 5.87, 31.5, .018, .4);
  for (let x = -15.5; x < 15.5; x += .28) for (const z of [5.76, 5.92]) cylinder(platform, mat('#ddc080'), x, -2.409, z, .027, .02, 6);
  box(platform, mat('#cbcbb6'), 0, -2.425, 6.11, 31.6, .014, .07);
  rail(platform, -2.98, 7.5);
  box(platform, tile, 0, -.45, -4.8, 31.8, 3.6, .3);
  box(platform, mat('#3a686b'), 0, -.8, -4.62, 31.5, .45, .05);
  for (const x of [-12.7, -5.6, 1.7, 9.3, 15]) {
    box(platform, concrete, x, -.4, .1, .45, 4, .6);
    box(platform, mat('#376366'), x, -1.6, .1, .48, 1.1, .63);
    box(platform, cool, x, 1.18, 2.3, 4.5, .05, .14);
    box(platform, dark, x, 1.29, 2.3, 4.65, .13, .3);
    glow(platform, '#7dc8e7', x, -2.414, 2.7, 6.5, 5, .15);
    sign(platform, '澳門輕軌  MACAO LRT', x, .05, -4.62, 3.5, .62, { bg: '#24494e', color: '#d2e5dc', glow: .45 });
  }
  for (const x of [-10.5, 5.8, 12.6]) {
    for (const dx of [-.8, .8]) box(platform, steel, x + dx, -2.07, 1.9, .09, .66, .65);
    box(platform, steel, x, -1.77, 1.9, 2.1, .1, .65, .035);
    box(platform, steel, x, -1.47, 1.62, 2.1, .5, .065, .025);
    for (let k = 0; k < 4; k++) box(platform, dark, x - .9 + k * .6, -1.7, 1.9, .03, .3, .7);
  }
  sign(platform, '澳門輕軌  /  MACAO LRT    →', 2.5, .71, 4.18, 6.2, .53, { color: '#ecc58b', glow: .9 });
  sign(platform, '23:48     下一班  01 分', 11.4, .6, 3.8, 3.2, .46, { color: '#d5aa62', glow: .9 });
  for (const x of [-8, 7.6]) { box(platform, dark, x, -.15, -4.59, 1.5, 2.35, .08); sign(platform, x < 0 ? 'NIGHT\nWALKS' : '看見\n城市', x, -.13, -4.53, 1.31, 2.15, { bg: x < 0 ? '#776545' : '#315b63', color: '#ddd5b8', sub: 'MACAO · NOCTURNE', glow: .25 }); }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const x = side * (14.4 + k * .65);
      const points = [];
      for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; points.push([x, -2.6 + 3.25 * Math.sin(a), 7.5 + 2.5 * Math.cos(a)]); }
      tube(platform, darkConcrete, points, .14);
    }
    box(platform, darkConcrete, side * 16.35, -1.5, 4.75, 1.4, 3.2, .4);
  }
  for (let z of [8.8, 9.05, 9.3]) {
    tube(structure, mat('#38474a', .5, .6), [[-16.3, 4.98, z], [-7, 4.98, z], [-4.5, 4.94, z], [16.3, 4.98, z]], .055);
    for (let x = -15; x < 17; x += 2) beam(structure, steel, [x, 5.32, z], [x, 4.87, z], .025);
  }
  for (const y of [-.4, -.75, -1.06]) {
    tube(structure, mat(y === -.4 ? '#975c3e' : '#355860', .55, .5), [[-16.1, y, 10.1], [-11, y, 10.1], [-10.6, y - .15, 10.1], [16.2, y - .15, 10.1]], y === -.4 ? .11 : .05);
    for (let x = -15; x < 17; x += 1.8) box(structure, steel, x, y, 10.1, .04, .3, .32);
  }
  tube(structure, mat('#a3633f', .48, .5), [[-16.35, 5, 9.7], [-16.35, 1.7, 9.7], [-15.7, 1.2, 9.7], [-15.7, -2.7, 9.7]], .14);
  tube(structure, mat('#456a6c', .5, .5), [[16.35, 5, 9.7], [16.35, 2.5, 9.7], [15.9, 2.1, 9.7], [15.9, -2.7, 9.7]], .09);
  for (const x of [-15.7, 15.9]) for (let y = -2; y < 5; y += .8) box(structure, steel, x, y, 9.75, .39, .065, .3);

  const escalators = [];
  function escalator(z, reverse) {
    const top = [-7.4, 1.92, z], bottom = [.5, -2.43, z];
    const steps = new T.InstancedMesh(new T.BoxGeometry(.31, .16, .95), steel, 30); steps.castShadow = steps.receiveShadow = true; city.add(steps);
    escalators.push({ top, bottom, steps, reverse });
    for (const dz of [-.6, .6]) {
      beam(platform, mat('#8b9c9a', .3, .65), [top[0], top[1] + .3, z + dz], [bottom[0], bottom[1] + .3, z + dz], .18);
      beam(platform, mat('#527373', .28, .5), [top[0], top[1] + .62, z + dz], [bottom[0], bottom[1] + .62, z + dz], .09);
      tube(platform, black, [[top[0] - .5, top[1] + .8, z + dz], [top[0], top[1] + .87, z + dz], [bottom[0], bottom[1] + .87, z + dz], [bottom[0] + .6, bottom[1] + .8, z + dz]], .055);
      beam(platform, cool, [top[0], top[1] + .3, z + dz * 1.03], [bottom[0], bottom[1] + .3, z + dz * 1.03], .018);
    }
    box(concourse, steel, -7.68, 1.94, z, .55, .04, 1.14);
    box(platform, steel, .8, -2.41, z, .65, .04, 1.12);
    sign(concourse, reverse ? '↑' : '↓', -7.77, 2.42, z + .6, .2, .28, { bg: '#345b51', color: '#b8ecc5', glow: .6 });
  }
  escalator(1.6, false); escalator(3.1, true);

  box(deep, darkConcrete, 6.75, -9.33, 0, 9.2, .25, 22);
  rail(deep, -9.03, 6.65, 22, 'z');
  for (let z = -9.5; z <= 10.5; z += 1.25) {
    const points = [];
    for (let i = 0; i <= 16; i++) { const a = i * Math.PI / 16; points.push([6.7 + 3.2 * Math.cos(a), -8.85 + 3.6 * Math.sin(a), z]); }
    tube(deep, concrete, points, .13);
  }
  box(deep, darkConcrete, 3.24, -7.54, 0, .2, 3, 22);
  box(deep, darkConcrete, 10.18, -7.54, 0, .2, 3, 22);
  for (const x of [3.55, 9.85]) {
    box(deep, steel, x, -7.3, 0, .08, .08, 21.8);
    for (let z = -9; z <= 10; z += 3) { box(deep, cool, x, -6.4, z, .12, .09, .8); glow(deep, '#63bbca', 6.7, -9.15, z, 5, 4, .16); }
  }
  sign(deep, '交叉隧道 · 藝術剖面', 6.7, -5.85, 11.2, 4.5, .57, { bg: '#2d5256', color: '#c2e4df', glow: .4 });
  sign(structure, 'MACAO  /  澳門', -8.8, -6.3, 11.06, 5.2, .65, { bg: '#443e37', color: '#b6a388', glow: .03 });
  sign(structure, '地層觀察  ·  SECTION 001', -8.8, -7.1, 11.07, 5.2, .35, { bg: '#443e37', color: '#99846b', glow: .02 });

  for (const g of [structure, street, concourse, platform, deep]) batch(g);
  return { city, street, concourse, platform, deep, entrance, escalators, turnstiles };
}
