import * as T from 'three';
import { box, cylinder, sphere, beam, sign, glow, mat, batch } from './geometry.js';
import { trainState, trafficState, streetCarX, mod, smooth } from './timeline.js';

const xClip = [new T.Plane(new T.Vector3(1, 0, 0), 17), new T.Plane(new T.Vector3(-1, 0, 0), 17)];
const zClip = [new T.Plane(new T.Vector3(0, 0, 1), 10.8), new T.Plane(new T.Vector3(0, 0, -1), 10.8)];
function clip(group, planes) {
  const cache = new Map();
  group.traverse(o => { if (o.isMesh) { if (!cache.has(o.material)) { const m = o.material.clone(); m.clippingPlanes = planes; m.clipShadows = true; cache.set(o.material, m); } o.material = cache.get(o.material); } });
}
function buildTrain(world, isDeep = false) {
  const train = new T.Group(), shell = new T.Group(); train.add(shell); world.add(train);
  const silver = mat('#e6ece9', .3, .35), roof = mat('#164e86', .32, .45), dark = mat('#182b31', .25, .55);
  const stripe = mat('#e7a14b', .32, .35);
  const interior = mat('#b6c7c1', .6, 0, '#9cd5d5', .18);
  const glass = mat('#223a41', .15, .55, '#88bdb6', .15);
  const warmGlass = mat('#93b4b0', .22, .32, '#b5dfd3', .6);
  const doors = [];
  const coachLength = 7.2, space = 7.65;
  for (let coach = 0; coach < 2; coach++) {
    const cx = (coach - .5) * space;
    box(shell, roof, cx, .27, 0, coachLength, .3, 2.27, .13);
    box(shell, interior, cx, .45, 0, coachLength - .12, .13, 2.08);
    box(shell, roof, cx, 2.09, 0, coachLength, .22, 2.23, .12);
    box(shell, silver, cx, 1.94, 0, coachLength, .21, 2.22);
    box(shell, roof, cx, 2.25, 0, 3.4, .13, 1.2, .055);
    for (let k = 0; k < 7; k++) box(shell, dark, cx - 1.5 + k * .5, 2.324, 0, .035, .012, 1.0);
    for (const side of [-1, 1]) {
      const z = side * 1.11;
      for (const [dx, w] of [[-2.83, 1.44], [0, 1.81], [2.83, 1.44]]) {
        box(shell, silver, cx + dx, .79, z, w, .72, .09);
        box(shell, stripe, cx + dx, .93, z + side * .048, w, .17, .022);
        box(shell, warmGlass, cx + dx, 1.48, z, w - .18, .68, .065, .07);
        box(shell, dark, cx + dx - w / 2 + .055, 1.43, z + side * .01, .11, .87, .12);
        box(shell, dark, cx + dx + w / 2 - .055, 1.43, z + side * .01, .11, .87, .12);
        box(shell, silver, cx + dx, 1.83, z, w, .1, .1);
        box(shell, dark, cx + dx, 1.48, z + side * .045, .04, .68, .015);
        box(shell, mat('#527a80'), cx + dx, .78, side * .7, w - .2, .3, .4);
      }
      sign(shell, '澳門輕軌  MACAO LRT', cx, .58, z + side * .06, 1.64, .14, { bg: '#e6ece9', color: '#164e86', glow: .05, rotate: side < 0 ? Math.PI : 0 });
      for (const dx of [-1.55, 1.55]) {
        for (const dir of [-1, 1]) {
          const door = new T.Group(); door.position.set(cx + dx + dir * .29, 0, z + side * .025); train.add(door);
          box(door, silver, 0, 1.13, 0, .575, 1.41, .06);
          box(door, glass, 0, 1.43, side * .04, .41, .56, .025, .035);
          box(door, stripe, 0, .93, side * .044, .57, .16, .018);
          box(door, dark, -dir * .24, 1.06, side * .048, .035, .18, .02);
          batch(door); doors.push({ group: door, base: door.position.x, dir, side });
        }
        box(shell, interior, cx + dx, .43, side * .9, 1.3, .1, .52);
        box(shell, mat('#d3e8d7', .4, 0, '#cce7ce', 1.2), cx + dx, 1.97, side * .85, 1.0, .045, .035);
      }
    }
    for (const dx of [-2.4, 2.4]) {
      box(shell, dark, cx + dx, .16, 0, 1.35, .31, 1.6);
      for (const z of [-.79, .79]) for (const off of [-.43, .43]) { const wheel = cylinder(shell, mat('#2e3536', .36, .7), cx + dx + off, .12, z, .27, .14, 14); wheel.rotation.x = Math.PI / 2; }
    }
    for (const dx of [-3.62, 3.62]) {
      if ((coach === 0 && dx < 0) || (coach === 1 && dx > 0)) continue;
      box(shell, dark, cx + dx, 1.19, 0, .24, 1.7, 1.63, .1);
      for (let i = 0; i < 4; i++) box(shell, roof, cx + dx + i * .044, 1.19, 0, .02, 1.71, 1.66);
    }
    for (let p = 0; p < 6; p++) {
      const x = cx - 2.8 + p * 1.05;
      box(shell, mat(['#39555b', '#a18d71', '#695d5d'][p % 3]), x, 1.04, .17, .27, .48, .24, .04);
      sphere(shell, mat('#b99779'), x, 1.42, .17, .12);
      beam(shell, silver, [x + .35, .55, .7], [x + .35, 1.92, .7], .019);
    }
  }
  for (const dir of [-1, 1]) {
    const nose = dir * 7.425;
    box(shell, silver, nose, 1.17, 0, .24, 1.76, 2.12, .14);
    const windscreen = cylinder(shell, dark, nose + dir * .15, 1.5, 0, .94, .04, 8);
    windscreen.rotation.z = Math.PI / 2; windscreen.scale.x = .64;
    box(shell, stripe, nose + dir * .15, .95, 0, .035, .18, 2.04);
    const headlight = mat(dir > 0 ? '#f7f4d2' : '#a91c18', .1, 0, dir > 0 ? '#fff1cd' : '#f02414', dir > 0 ? 4 : 2);
    for (const z of [-.78, .78]) box(shell, headlight, nose + dir * .14, .78, z, .025, .14, .22);
    box(shell, dark, nose + dir * .16, .5, 0, .08, .17, .9);
  }
  const beamGlow = glow(train, '#c1ecf2', 11.2, .01, 0, 9, 3.3, .3);
  const spot = new T.SpotLight('#c8edf3', 33, 19, .25, .7, 1.2);
  spot.position.set(7.65, 1.2, 0); spot.target.position.set(19, -.3, 0); train.add(spot, spot.target);
  batch(shell); clip(train, isDeep ? zClip : xClip);
  train.position.set(isDeep ? 6.7 : 0, isDeep ? -8.88 : -2.83, isDeep ? 0 : 7.5);
  if (isDeep) { train.rotation.y = -Math.PI / 2; train.scale.setScalar(.88); }
  return { train, doors, spot, beamGlow };
}
function vehicle(world, kind, color, direction, index) {
  const g = new T.Group(); world.add(g);
  const car = mat(color, .21, .7), dark = mat('#17262d', .2, .48), rubber = mat('#111c20', .8), chrome = mat('#a0b1b4', .2, .85);
  const bus = kind === 'bus', length = bus ? 5.7 : 3.25, width = bus ? 1.66 : 1.48;
  box(g, car, 0, .52, 0, length, .6, width, .15);
  if (bus) {
    box(g, car, 0, 1.2, 0, 5.65, 1.12, 1.63, .13);
    box(g, mat('#d1d5c2', .35, .4), 0, 1.84, 0, 5.56, .13, 1.6, .055);
    for (const side of [-1, 1]) {
      for (let x = -2.12; x < 2.5; x += .83) box(g, mat('#557974', .17, .45, '#91bea1', .22), x, 1.37, side * .825, .71, .6, .03, .035);
      box(g, mat('#cbb577'), 0, .83, side * .837, 5.35, .11, .02);
    }
    box(g, dark, 2.825, 1.37, 0, .03, .66, 1.39);
    sign(g, '澳門  MACAO', 2.844, 1.75, 0, 1.3, .18, { bg: '#142326', color: '#ddca83', glow: 1, rotate: Math.PI / 2 });
    box(g, chrome, -.8, 1.98, 0, 1.55, .2, 1.2, .06);
  } else {
    box(g, dark, -.16, 1.02, 0, 1.83, .55, 1.31, .17);
    box(g, kind === 'taxi' ? mat('#efe2bb', .4, .2) : car, -.25, 1.29, 0, 1.65, .12, 1.3, .045);
    for (const side of [-1, 1]) { box(g, car, -.21, 1.02, side * .664, .075, .49, .035); box(g, car, -.99, 1.02, side * .58, .075, .49, .08); box(g, chrome, -.52, .79, side * .75, .19, .04, .025); box(g, chrome, .5, .8, side * .76, .19, .04, .02); box(g, car, .56, .99, side * .81, .23, .12, .17, .045); }
    if (kind === 'taxi') { box(g, mat('#ddd8b3', .4, 0, '#ffde8e', .8), -.1, 1.43, 0, .59, .17, .38, .04); sign(g, 'TAXI', -.1, 1.45, .2, .48, .12, { bg: '#d6c485', color: '#36352d', glow: .2 }); }
  }
  for (const x of [-length * .32, length * .31]) for (const side of [-1, 1]) {
    const tire = cylinder(g, rubber, x, .32, side * width / 2, bus ? .34 : .29, .2, 16); tire.rotation.x = Math.PI / 2;
    const hub = cylinder(g, chrome, x, .32, side * (width / 2 + .11), bus ? .19 : .17, .02, 10); hub.rotation.x = Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    box(g, mat('#e8eace', .18, 0, '#fff0c1', 3.2), length / 2 + .008, .57, side * .51, .025, .16, .3);
    box(g, mat('#9b2520', .2, 0, '#ff3e22', 2), -length / 2 - .006, .63, side * .51, .025, .13, .25);
  }
  box(g, chrome, length / 2 + .03, .37, 0, .05, .1, width * .83);
  box(g, dark, length / 2 + .065, .49, 0, .025, .12, .42);
  glow(g, '#ffe5a7', length / 2 + 1.7, -.014, 0, 5, 2, .28);
  glow(g, '#fc5030', -length / 2 - .5, -.013, 0, 1.6, 1.4, .14);
  batch(g); clip(g, xClip);
  g.position.y = 6.14; g.position.z = direction > 0 ? -.6 : 2.8; if (direction < 0) g.rotation.y = Math.PI;
  return { g, index, direction, length };
}
export function buildTransit(world) {
  const primary = buildTrain(world), lower = buildTrain(world, true);
  const cars = [vehicle(world, 'taxi', '#171d20', 1, 0), vehicle(world, 'car', '#657779', 1, 1), vehicle(world, 'bus', '#c34b43', 1, 3), vehicle(world, 'car', '#c6c9bc', -1, 0), vehicle(world, 'taxi', '#171d20', -1, 1), vehicle(world, 'car', '#743f32', -1, 2), vehicle(world, 'car', '#273843', 1, 5)];
  const lights = [];
  for (const [x, z, rotation] of [[-.6, -2.7, Math.PI], [4, 4.7, 0]]) {
    const g = new T.Group(); g.position.set(x, 6.25, z); g.rotation.y = rotation; world.add(g);
    cylinder(g, mat('#414c4b', .5, .7), 0, 1.35, 0, .045, 2.7);
    box(g, mat('#182425'), 0, 2.7, 0, .3, .93, .24, .06);
    const signal = {};
    for (const [i, name, color] of [[0, 'red', '#f1603c'], [1, 'amber', '#edc276'], [2, 'green', '#86d9a0']]) {
      const material = new T.MeshStandardMaterial({ color: '#263630', emissive: color, emissiveIntensity: 0, roughness: .4 });
      const lens = sphere(g, material, 0, 2.99 - i * .29, .131, .09, 1, 1, .24); signal[name] = material;
      box(g, mat('#1b2325'), 0, 3.09 - i * .29, .18, .22, .03, .25);
    }
    const walkMaterial = new T.MeshStandardMaterial({ color: '#abc4b1', emissive: '#92e6b1', emissiveIntensity: 0 });
    box(g, mat('#19282a'), .24, 1.99, 0, .29, .36, .17);
    box(g, walkMaterial, .24, 2.0, .095, .12, .2, .014);
    lights.push({ signal, walkMaterial });
  }
  function update(time) {
    const state = trainState(time), traffic = trafficState(time);
    primary.train.position.x = state.x;
    primary.train.visible = Math.abs(state.x) < 30;
    for (const door of primary.doors) door.group.position.x = door.base + door.dir * state.doors * .53;
    primary.spot.intensity = state.phase === 'approaching' ? 42 : 24;
    const lowerClock = mod(time + 8, 24);
    lower.train.position.z = -37 + lowerClock / 24 * 74;
    lower.train.visible = Math.abs(lower.train.position.z) < 25;
    for (const car of cars) car.g.position.x = streetCarX(time, car.index, car.direction);
    for (const { signal, walkMaterial } of lights) {
      for (const [name, material] of Object.entries(signal)) material.emissiveIntensity = name === traffic.vehicles ? 3.5 : .025;
      walkMaterial.emissive.set(traffic.pedestrians ? '#7de9ac' : '#ea6951'); walkMaterial.emissiveIntensity = 1.7;
    }
    return { train: state, traffic, lowerClock };
  }
  return { primary, lower, cars, update };
}
