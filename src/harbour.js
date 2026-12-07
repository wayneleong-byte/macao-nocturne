import * as T from 'three';
import { box, cylinder, sphere, beam, sign, glow, mat, batch } from './geometry.js';
import { harbourState } from './harbour-motion.js';

const TAU = Math.PI * 2;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function group(parent, name) {
  const result = new T.Group(); result.name = name; parent.add(result); return result;
}
function protect(group) {
  group.traverse(object => { if (object.isMesh) object.userData.dynamic = true; });
}

// Closed, faceted boat sections along +X. UVs keep these compatible with the
// existing static batch helper; no external models, textures or font assets.
function loft(parent, material, sections, z = 0) {
  const rings = sections.map(([x, bottom, top, width]) => [
    [x, bottom, z - width], [x, top, z - width],
    [x, top, z + width], [x, bottom, z + width],
  ]);
  const vertices = [], uvs = [];
  const triangle = (a, b, c) => {
    for (const point of [a, b, c]) { vertices.push(...point); uvs.push(point[0] / 10 + .5, point[2] / 4 + .5); }
  };
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < 4; j++) {
      const a = rings[i][j], b = rings[i][(j + 1) % 4];
      const c = rings[i + 1][(j + 1) % 4], d = rings[i + 1][j];
      triangle(a, b, c); triangle(a, c, d);
    }
  }
  const first = rings[0], last = rings[rings.length - 1];
  triangle(first[2], first[1], first[0]); triangle(first[3], first[2], first[0]);
  triangle(last[0], last[1], last[2]); triangle(last[0], last[2], last[3]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

function railing(parent, material, x0, x1, y, z) {
  beam(parent, material, [x0, y, z], [x1, y, z], .032, 6);
  beam(parent, material, [x0, y - .33, z], [x1, y - .33, z], .023, 6);
  const count = Math.ceil((x1 - x0) / .9);
  for (let i = 0; i <= count; i++) {
    const x = x0 + (x1 - x0) * i / count;
    beam(parent, material, [x, y - .66, z], [x, y, z], .03, 6);
  }
}

function buildFerry(parent, palette, blue = false) {
  const ship = group(parent, blue ? 'blue-white-passing-catamaran' : 'red-docking-catamaran');
  const accent = blue ? palette.blue : palette.red;
  const hull = blue ? palette.ivory : palette.red;
  for (const z of [-1.02, 1.02]) {
    loft(ship, hull, [[-4.65, -.32, .6, .31], [-3.7, -.52, .69, .5], [2.7, -.37, .76, .48], [4.72, .15, .86, .015]], z);
    loft(ship, palette.navy, [[-4.65, -.34, -.16, .31], [-3.7, -.54, -.25, .5], [2.7, -.39, -.13, .48], [4.7, .14, .23, .014]], z);
    box(ship, palette.black, -4.55, .32, z, .14, .36, .43);
  }
  // The open slot between the two hulls remains visible at bow and stern.
  loft(ship, palette.ivory, [[-4.28, .71, 1.28, 1.48], [2.6, .75, 1.28, 1.51], [4.3, .9, 1.28, .67], [4.7, 1.02, 1.24, .03]]);
  loft(ship, accent, [[-4.28, .8, 1.02, 1.495], [2.6, .85, 1.08, 1.525], [4.3, 1, 1.18, .68], [4.7, 1.1, 1.23, .035]]);
  loft(ship, palette.ivory, [[-3.62, 1.28, 2.2, 1.13], [1.82, 1.28, 2.32, 1.15], [2.95, 1.28, 1.85, .91]]);
  loft(ship, palette.glass, [[-3.48, 1.66, 2.08, 1.14], [1.82, 1.7, 2.2, 1.16], [2.82, 1.64, 1.82, .945]]);
  for (const z of [-1.17, 1.17]) {
    for (let x = -3.15; x < 1.9; x += .59) box(ship, palette.ivory, x, 1.89, z, .055, .55, .025);
    box(ship, accent, -.65, 1.49, z, 5.65, .13, .04);
    // Door near the jetbridge landing, open-looking dark recess and grab bars.
    box(ship, palette.navy, -1.6, 1.65, z * 1.008, .49, .72, .025);
    beam(ship, palette.silver, [-1.28, 1.43, z * 1.03], [-1.28, 1.91, z * 1.03], .022, 6);
  }
  loft(ship, palette.ivory, [[-3.8, 2.15, 2.32, 1.2], [1.9, 2.28, 2.44, 1.23], [2.9, 1.88, 2.03, .99]]);
  loft(ship, accent, [[-.1, 2.31, 2.82, .78], [1.52, 2.38, 2.89, .78], [2.16, 2.17, 2.61, .56]]);
  loft(ship, palette.glass, [[.14, 2.59, 2.78, .79], [1.52, 2.6, 2.84, .79], [2.1, 2.43, 2.59, .57]]);
  box(ship, palette.ivory, .7, 2.9, 0, 2.1, .14, 1.74, .08);
  for (const z of [-1.38, 1.38]) railing(ship, palette.silver, -4.05, 3.03, 1.66, z);
  for (const x of [-4, 3.08]) beam(ship, palette.silver, [x, 1.66, -1.35], [x, 1.66, 1.35], .025, 6);
  // Mast, radar, radio aerials, navigation lamps and two exhaust stacks.
  beam(ship, palette.silver, [-.75, 2.4, 0], [-.75, 3.72, 0], .045, 6);
  beam(ship, palette.silver, [-.75, 3.37, -.53], [-.75, 3.37, .53], .035, 6);
  box(ship, palette.ivory, -.75, 3.69, 0, .55, .09, .24);
  sphere(ship, palette.lamp, -.75, 3.85, 0, .055);
  for (const z of [-.65, .65]) {
    cylinder(ship, palette.navy, -2.55, 2.58, z, .13, .51, 8);
    cylinder(ship, palette.silver, -2.55, 2.85, z, .16, .08, 8);
  }
  sphere(ship, palette.red, -.7, 3.38, -.57, .067);
  sphere(ship, palette.green, -.7, 3.38, .57, .067);
  for (const z of [-.87, .87]) sphere(ship, palette.lamp, 2.62, 1.65, z, .07);
  sign(ship, blue ? '氹仔快線' : '氹仔 01', -1.25, 1.05, 1.53, 2.1, .26,
    { bg: blue ? '#296384' : '#a64035', color: '#fff5da', glow: .15 });
  batch(ship);
  // Clone per vessel AFTER batching: never change the shared geometry.js material cache.
  const materials = [];
  ship.traverse(object => {
    if (!object.isMesh) return;
    object.material = object.material.clone();
    object.material.transparent = true;
    materials.push(object.material);
    object.userData.dynamic = true;
  });
  return { ship, materials };
}

function roadVehicle(parent, palette, x, z, bus = false, angle = 0) {
  const vehicle = group(parent, bus ? 'local-bus' : 'black-cream-taxi');
  vehicle.position.set(x, 1.28, z); vehicle.rotation.y = angle;
  const length = bus ? 5.35 : 2.5, width = bus ? 1.52 : 1.18;
  box(vehicle, bus ? palette.ivory : palette.black, 0, .65, 0, length, bus ? 1.25 : .55, width, .12);
  box(vehicle, palette.glass, 0, bus ? 1.35 : 1.03, 0, length * .77, bus ? .64 : .4, width * .91, .07);
  box(vehicle, bus ? palette.ivory : palette.cream, -.1, bus ? 1.72 : 1.28, 0, length * .86, .14, width * .98, .06);
  if (bus) {
    for (const side of [-1, 1]) {
      box(vehicle, palette.green, 0, .67, side * .766, length * .96, .27, .025);
      for (let dx = -1.85; dx <= 1.85; dx += .74) box(vehicle, palette.ivory, dx, 1.33, side * .704, .055, .62, .025);
    }
  } else box(vehicle, palette.lamp, 0, 1.43, 0, .38, .16, .3, .04);
  for (const dx of [-length * .32, length * .32]) {
    for (const side of [-1, 1]) {
      const wheel = cylinder(vehicle, palette.black, dx, .3, side * width / 2, .27, .13, 10);
      wheel.rotation.x = Math.PI / 2;
      const hub = cylinder(vehicle, palette.silver, dx, .3, side * (width / 2 + .07), .12, .015, 8);
      hub.rotation.x = Math.PI / 2;
    }
  }
  for (const side of [-1, 1]) {
    box(vehicle, palette.lamp, length / 2 + .005, .68, side * width * .31, .024, .16, .22);
    box(vehicle, palette.red, -length / 2 - .005, .68, side * width * .31, .024, .15, .18);
  }
  if (bus) sign(vehicle, '51A 氹仔', 1.24, 1.42, width / 2 + .012, 1.26, .29, { bg: '#18312a', color: '#e6d496' });
}

function buildTerminal(parent, palette) {
  const fixed = group(parent, 'terminal-cutaway');
  // Finished floor meets the concourse, jetbridge and ferry deck at Y=1.28.
  fixed.position.y = -.15;
  const { stone, ivory, silver, glass, warm, navy, gold } = palette;
  // The cutaway is deliberate: rear shell + open front roof ribs reveal the hall.
  box(fixed, stone, 0, 1.3, -6.85, 34.8, .2, 9.8);
  box(fixed, warm, 0, 1.415, -6.65, 32.7, .03, 8.4);
  box(fixed, glass, 0, 3.05, -10.7, 32.7, 3.3, .14);
  for (const x of [-16.45, 16.45]) box(fixed, glass, x, 3.05, -7.6, .14, 3.3, 6.3);
  for (let x = -16; x <= 16; x += 2) {
    cylinder(fixed, ivory, x, 3.14, -10.45, .1, 3.6, 8);
    box(fixed, silver, x, 2.95, -10.59, .05, 3.2, .06);
  }
  for (const x of [-15.2, -7.6, 0, 7.6, 15.2]) {
    cylinder(fixed, silver, x, 3.12, -3.3, .075, 3.6, 8);
    beam(fixed, ivory, [x, 3.7, -3.3], [x, 5.45, -4.5], .075, 8);
  }
  const profile = [[-11.2, 4.95], [-9.9, 5.28], [-8.45, 6.0], [-6.9, 6.48], [-5.35, 6.52], [-4.05, 6.15], [-2.75, 5.57]];
  for (let bay = 0; bay <= 16; bay++) {
    const x = -17 + bay * 2.125;
    const lift = .34 * (Math.abs(x) / 17) ** 1.7;
    for (let k = 0; k < profile.length - 1; k++) {
      const [z0, y0] = profile[k], [z1, y1] = profile[k + 1];
      beam(fixed, ivory, [x, y0 + lift, z0], [x, y1 + lift, z1], .11, 8);
      beam(fixed, silver, [x, y0 + lift - .21, z0], [x, y1 + lift - .21, z1], .035, 6);
      // Omit front central roof sheets to expose seating and boarding concourse.
      if (bay < 16 && (k < 3 || bay < 2 || bay > 13)) {
        const panel = box(fixed, k % 2 ? palette.roof : ivory, x + 1.0625,
          (y0 + y1) / 2 + lift - .035, (z0 + z1) / 2, 2.06, .11, Math.hypot(y1 - y0, z1 - z0));
        panel.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
      }
    }
  }
  for (const [z, y] of [[-10, 5.05], [-6.9, 6.22], [-2.77, 5.43]]) {
    beam(fixed, silver, [-17.1, y, z], [17.1, y, z], .045, 6);
  }
  // Interior light coffers and a continuous warm ceiling ribbon.
  for (const x of [-12, -6, 0, 6, 12]) box(fixed, palette.lamp, x, 4.52, -6.1, 3.45, .065, .25);
  box(fixed, gold, 0, 4.64, -3.27, 31, .055, .07);
  // Check-in desks, monitors, belt dividers and luggage stacks.
  for (let i = 0; i < 6; i++) {
    const x = -12.5 + i * 2.1;
    box(fixed, ivory, x, 1.87, -8.55, 1.73, .94, .87, .045);
    box(fixed, navy, x, 2.38, -8.51, 1.85, .095, 1.02);
    box(fixed, glass, x + .4, 2.68, -8.46, .47, .39, .065);
    box(fixed, silver, x + .4, 2.46, -8.46, .045, .2, .045);
    box(fixed, gold, x, 2.13, -8.09, .94, .035, .02);
    box(fixed, palette.leather, x - .29, 1.65, -7.74, .42, .46, .3, .04);
    beam(fixed, silver, [x - .44, 1.91, -7.74], [x - .19, 1.91, -7.74], .025, 6);
  }
  for (const z of [-7.4, -6.35]) {
    for (const x of [-13.4, -10.9, -8.4, -5.9, -3.4]) {
      cylinder(fixed, silver, x, 1.85, z, .03, .88, 6);
      cylinder(fixed, navy, x, 1.44, z, .14, .05, 8);
    }
    for (let x = -13.4; x < -4; x += 2.5) beam(fixed, palette.red, [x, 2.22, z], [x + 2.5, 2.22, z], .022, 6);
  }
  // Waiting-area benches, clearly separated from the walking loop at z=-4.3.
  for (const z of [-8.65, -6.9]) {
    for (let x = 3.4; x < 13; x += 1.32) {
      box(fixed, palette.blue, x, 1.92, z, .83, .16, .64, .045);
      box(fixed, palette.blue, x, 2.24, z - .26, .83, .54, .1, .04);
      for (const dx of [-.27, .27]) box(fixed, silver, x + dx, 1.65, z, .045, .5, .37);
    }
  }
  // Baggage conveyor and a pair of trolleys in the arrivals hall.
  box(fixed, silver, 13.7, 1.78, -5.45, 4.45, .37, 1.1, .17);
  box(fixed, navy, 13.7, 1.98, -5.45, 4.25, .07, .93, .18);
  for (let x = 12; x < 15.7; x += .25) box(fixed, silver, x, 2.02, -5.45, .025, .015, .87);
  for (const x of [12.3, 13.4, 15]) box(fixed, palette.leather, x, 2.2, -5.44, .51, .33, .39, .045);
  for (const x of [-15.5, 16]) {
    box(fixed, silver, x, 1.55, -4.8, .58, .08, .83);
    beam(fixed, silver, [x - .28, 1.52, -5.17], [x - .28, 2.28, -5.17], .026, 6);
    beam(fixed, silver, [x + .28, 1.52, -5.17], [x + .28, 2.28, -5.17], .026, 6);
    beam(fixed, silver, [x - .28, 2.28, -5.17], [x + .28, 2.28, -5.17], .03, 6);
    box(fixed, palette.leather, x, 1.85, -4.85, .46, .53, .57, .04);
    for (const dx of [-.23, .23]) sphere(fixed, navy, x + dx, 1.43, -4.56, .09);
  }
  // Low front glazing only at the two ends: the middle is an open cutaway.
  const glazing = new T.MeshStandardMaterial({ color: '#c1b386', transparent: true, opacity: .17, roughness: .2, metalness: .18, depthWrite: false });
  for (const x of [-12.1, 12.1]) {
    box(fixed, glazing, x, 2.95, -3.26, 6.3, 2.9, .025);
    for (let dx = -3; dx <= 3; dx += 1) box(fixed, silver, x + dx, 2.95, -3.22, .045, 2.9, .065);
  }
  sign(fixed, '氹仔客運碼頭', 0, 5.1, -2.66, 13.2, 1.21,
    { bg: '#183337', color: '#f3e6be', sub: 'TAIPA FERRY TERMINAL · MACAU', glow: .65 });
  sign(fixed, '離境', -8.3, 3.86, -3.12, 3.45, .7, { bg: '#273b39', sub: 'DEPARTURES', glow: .5 });
  sign(fixed, '抵達', 8.4, 3.86, -3.12, 3.45, .7, { bg: '#273b39', sub: 'ARRIVALS', glow: .5 });
  sign(fixed, '辦理登船手續', -7.2, 3.44, -8.3, 6.8, .51, { bg: '#384941', sub: 'CHECK-IN 01—06', glow: .4 });
}

function buildJetbridge(fixed, palette, x, number) {
  box(fixed, palette.silver, x, 1.23, -1.09, 1.58, .1, 4.34);
  for (const z of [-2.7, -.5, .92]) {
    for (const side of [-1, 1]) {
      cylinder(fixed, palette.silver, x + side * .67, 1.61, z, .052, 2.38, 8);
    }
  }
  box(fixed, palette.ivory, x, 2.85, -1.09, 1.78, .15, 4.34);
  for (const side of [-1, 1]) {
    box(fixed, palette.glass, x + side * .75, 2.07, -1.09, .04, .97, 4.25);
    beam(fixed, palette.silver, [x + side * .78, 1.56, -3.2], [x + side * .78, 1.56, 1.04], .034, 6);
    for (let z = -3.1; z < 1.1; z += .66) box(fixed, palette.ivory, x + side * .78, 2.06, z, .045, 1.45, .055);
  }
  sign(fixed, `碼頭 ${number}`, x, 3.06, 1.095, 1.66, .45, { bg: '#263d3b', glow: .5 });
}

function createGangway(parent, palette) {
  const gangway = group(parent, 'telescopic-boarding-gangway');
  // Local Z=0 stays at the jetbridge; extension reaches the ferry side deck.
  box(gangway, palette.silver, 0, 1.23, .7, 1.19, .1, 1.4);
  for (const x of [-.57, .57]) {
    beam(gangway, palette.ivory, [x, 1.89, 0], [x, 1.89, 1.4], .028, 6);
    for (const z of [.08, .7, 1.32]) beam(gangway, palette.ivory, [x, 1.28, z], [x, 1.89, z], .025, 6);
  }
  for (let z = .12; z < 1.4; z += .21) box(gangway, palette.gold, 0, 1.285, z, 1.13, .009, .035);
  batch(gangway); protect(gangway);
  gangway.position.set(-4.6, 0, 1.05);
  return gangway;
}

function buildWater(parent, palette) {
  const water = group(parent, 'animated-water');
  // Small ribbons use one draw each for all surface ripples and all vessel wakes.
  const strips = new T.InstancedMesh(new T.BoxGeometry(1, .012, 1), palette.ripple, 92);
  const foam = new T.InstancedMesh(new T.BoxGeometry(1, .014, 1), palette.foam, 72);
  strips.name = 'water-wave-strips'; foam.name = 'clipped-twin-hull-wakes';
  strips.frustumCulled = foam.frustumCulled = false;
  water.add(strips, foam); protect(water);
  const dummy = new T.Object3D();
  function instance(mesh, index, x, y, z, length, width, yaw = 0) {
    dummy.position.set(x, y, z); dummy.scale.set(Math.max(0, length), 1, width);
    dummy.rotation.set(0, yaw, 0); dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix);
  }
  return (time, vessels) => {
    for (let i = 0; i < 92; i++) {
      const row = Math.floor(i / 12), col = i % 12;
      const wave = time * TAU / 12 + i * 1.83;
      const x = -21 + col * 3.7 + .28 * Math.sin(wave);
      const z = 1.6 + row * 1.89 + .19 * Math.sin(wave * 2);
      const length = .35 + (Math.sin(i * 29.1) + 1) * .61;
      instance(strips, i, x, .036 + .008 * Math.sin(wave), z, length, .025 + .018 * (1 + Math.cos(wave)), .055 * Math.sin(wave));
    }
    let index = 0;
    for (const vessel of vessels) {
      const direction = Math.cos(vessel.angle) > 0 ? 1 : -1;
      const strength = vessel.opacity * Math.min(vessel.speed / 1.4, 1);
      for (let i = 0; i < 18; i++) {
        const p = i / 17;
        for (const side of [-1, 1]) {
          const x = vessel.x - direction * (4.2 + p * 6.6);
          const z = vessel.z + side * (1.02 + p * 1.3);
          const length = (.28 + .48 * p) * strength * (1 - p * .7);
          // Clip the ribbon endpoints to water bounds rather than wrapping a wake.
          const left = clamp(x - length / 2, -22.7, 22.7), right = clamp(x + length / 2, -22.7, 22.7);
          const pulse = .65 + .35 * Math.sin(time * TAU / 3 - i * .9) ** 2;
          instance(foam, index++, (left + right) / 2, .055, clamp(z, .8, 15.7), right - left, .035 * strength * pulse, 0);
        }
      }
    }
    strips.instanceMatrix.needsUpdate = foam.instanceMatrix.needsUpdate = true;
  };
}

function buildTravellers(parent, palette) {
  const people = group(parent, 'moving-terminal-travellers');
  const count = 17;
  const parts = {
    body: new T.InstancedMesh(new T.CylinderGeometry(.13, .16, .4, 7), palette.navy, count),
    head: new T.InstancedMesh(new T.SphereGeometry(.11, 8, 6), palette.skin, count),
    limbs: new T.InstancedMesh(new T.BoxGeometry(.075, .32, .09), palette.navy, count * 4),
    bags: new T.InstancedMesh(new T.BoxGeometry(.21, .3, .16), palette.leather, count),
  };
  for (const [name, mesh] of Object.entries(parts)) {
    mesh.name = `traveller-${name}`; mesh.castShadow = true; mesh.frustumCulled = false; people.add(mesh);
  }
  protect(people);
  const dummy = new T.Object3D();
  function place(mesh, index, person, dx, dy, dz, tilt = 0) {
    const c = Math.cos(person.angle), s = Math.sin(person.angle);
    dummy.position.set(person.x + dx * c + dz * s, person.y + dy, person.z - dx * s + dz * c);
    dummy.rotation.set(tilt, person.angle, 0);
    const scale = person.visible ? person.scale : 0;
    dummy.scale.set(scale, scale, scale); dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix);
  }
  return (state) => {
    const travellers = [...state.walkers, ...state.passengers];
    travellers.forEach((person, i) => {
      const stride = Math.sin(state.clock * TAU / 1.2 + i * 2) * .35;
      place(parts.body, i, person, 0, .52, 0);
      place(parts.head, i, person, 0, .84, 0);
      for (const side of [-1, 1]) {
        const limb = i * 4 + (side < 0 ? 0 : 2);
        place(parts.limbs, limb, person, side * .07, .18, 0, stride * side);
        place(parts.limbs, limb + 1, person, side * .19, .48, 0, -stride * side);
      }
      place(parts.bags, i, person, .25, .17, -.12);
    });
    for (const mesh of Object.values(parts)) mesh.instanceMatrix.needsUpdate = true;
  };
}

/** Build an artistic Taipa miniature. All coordinates are parent-local. */
export function buildHarbour(parent) {
  const root = group(parent, 'taipa-ferry-terminal');
  const fixed = group(root, 'harbour-static');
  const palette = {
    base: mat('#142a2d', .76), stone: mat('#738482', .84), paving: mat('#9b9c8a', .86),
    navy: mat('#233c40', .6), black: mat('#172323', .66), ivory: mat('#deded0', .45, .16),
    cream: mat('#d7cdb0', .66), silver: mat('#8ba4a2', .34, .65), roof: mat('#869e9b', .52, .24),
    glass: mat('#284e55', .22, .35, '#467169', .12), warm: mat('#b09b76', .76, 0, '#b58b50', .13),
    lamp: mat('#ead9a8', .36, .1, '#ffd48c', 1.6), gold: mat('#bdae72', .48, .32, '#dfb878', .12),
    red: mat('#b34535', .5, .15), blue: mat('#397b99', .5, .18), green: mat('#537862', .76),
    leather: mat('#9e7452', .81), skin: mat('#bc9b7a', .85), water: mat('#153e43', .28, .35),
    ripple: mat('#426d6c', .4, .25, '#224f51', .15), foam: mat('#8baea2', .7, 0, '#528580', .1),
  };
  // Rectangular floating section: precise outer limits X +/-23, Z +/-16, Y=-4.
  box(fixed, palette.base, 0, -2.37, 0, 46, 3.26, 32);
  box(fixed, palette.water, 0, -.37, 0, 46, .74, 32);
  box(fixed, palette.stone, 0, .57, -7.7, 46, 1.14, 16.6);
  box(fixed, palette.paving, 0, 1.19, -7.7, 46, .1, 16.6);
  box(fixed, palette.navy, 0, -.86, 15.98, 45.8, .1, .035);
  // Thin topographic bands on the exposed miniature section.
  for (const y of [-3.65, -3.43]) box(fixed, palette.silver, 0, y, 15.999, 45.5, .022, .001);
  box(fixed, palette.black, 0, 1.26, -13.75, 45.2, .03, 3.12);
  for (const x of [-20, 20]) box(fixed, palette.black, x, 1.26, -6.85, 3.14, .03, 10.6);
  for (let x = -21; x < 23; x += 2.5) box(fixed, palette.cream, x, 1.281, -13.8, 1.2, .009, .07);
  for (const x of [-18.25, 18.25]) box(fixed, palette.ivory, x, 1.34, -6.75, .14, .17, 10.55);
  roadVehicle(fixed, palette, -11, -14.5);
  roadVehicle(fixed, palette, -7.5, -14.5);
  roadVehicle(fixed, palette, -20, -5.3, false, Math.PI / 2);
  roadVehicle(fixed, palette, 20, -7.9, true, Math.PI / 2);
  // Zebra markings by the bus bay, away from the interior walking routes.
  for (let z = -3.3; z < -1.7; z += .3) box(fixed, palette.ivory, 20, 1.283, z, 2.75, .01, .16);
  buildTerminal(fixed, palette);
  for (const [x, number] of [[-4.6, '01'], [9.6, '02']]) buildJetbridge(fixed, palette, x, number);
  // Quay furniture, rubber fenders, mooring bollards and rescue ladders.
  for (let x = -21; x <= 21; x += 3) {
    cylinder(fixed, palette.black, x, .42, .75, .17, 1.25, 10);
    box(fixed, palette.silver, x, .82, .64, .4, .11, .14);
    cylinder(fixed, palette.navy, x + .62, 1.41, .22, .105, .32, 8);
    box(fixed, palette.navy, x + .62, 1.58, .22, .41, .11, .13, .03);
    box(fixed, palette.gold, x, 1.251, .43, 1.48, .015, .12);
  }
  for (const [x0, x1] of [[-21.8, -5.7], [-3.5, 8.5], [10.7, 21.8]]) railing(fixed, palette.silver, x0, x1, 1.98, -.05);
  for (const x of [-13.4, 14.4]) {
    for (const dx of [-.26, .26]) beam(fixed, palette.gold, [x + dx, -.3, .92], [x + dx, 1.72, .92], .034, 6);
    for (let y = -.2; y < 1.7; y += .28) beam(fixed, palette.gold, [x - .26, y, .93], [x + .26, y, .93], .028, 6);
  }
  for (const x of [-17.6, 17.6]) {
    cylinder(fixed, palette.silver, x, 3.09, -.92, .065, 3.65, 8);
    box(fixed, palette.ivory, x, 4.94, -.7, .75, .13, .6, .06);
    box(fixed, palette.lamp, x, 4.865, -.65, .58, .025, .36);
    box(fixed, palette.stone, x, 1.48, -2.2, 1.6, .49, 1.15, .1);
    for (const dx of [-.4, .15, .44]) sphere(fixed, palette.green, x + dx, 1.99, -2.2, .46, 1, .8, 1);
  }
  for (const x of [-21, 21]) {
    for (const z of [7.8, 13.8]) {
      cylinder(fixed, palette.navy, x, .02, z, .37, .15, 10);
      cylinder(fixed, x < 0 ? palette.red : palette.green, x, .39, z, .2, .63, 8, .12);
      beam(fixed, palette.silver, [x, .65, z], [x, 1.24, z], .028, 6);
      sphere(fixed, palette.lamp, x, 1.28, z, .067);
    }
  }
  sign(fixed, '碼頭', 16, 2.24, .21, 2.5, .68, { bg: '#1b3439', color: '#e8d49d', sub: 'FERRY PIER', glow: .5 });
  batch(fixed);
  for (const x of [-10, 10]) {
    const light = new T.PointLight('#ffd59a', 34, 17, 2);
    light.position.set(x, 3.7, -5.1); root.add(light);
    glow(root, '#eecb82', x, .028, 1.56, 4.3, 1.8, .09);
  }
  const harbourLight = new T.PointLight('#7daaa5', 28, 27, 2);
  harbourLight.position.set(0, 7, 4); root.add(harbourLight);
  const ferry = buildFerry(root, palette);
  const passing = buildFerry(root, palette, true);
  const gangway = createGangway(root, palette);
  const water = buildWater(root, palette);
  const travellers = buildTravellers(root, palette);

  function poseVessel(model, state) {
    model.ship.visible = state.visible;
    model.ship.position.set(state.x, state.y, state.z);
    model.ship.rotation.y = state.angle;
    for (const material of model.materials) {
      material.opacity = state.opacity;
      material.depthWrite = state.opacity >= .999;
    }
  }
  function update(time) {
    const state = harbourState(time);
    poseVessel(ferry, state.ferry); poseVessel(passing, state.passing);
    gangway.visible = state.ferry.gangway > 0;
    gangway.scale.z = Math.max(.001, state.ferry.gangway);
    water(state.clock, [state.ferry, state.passing]);
    travellers(state);
    return {
      primary: state.primary, secondary: state.secondary, progress: state.progress,
      traffic: null, activity: state.activity,
    };
  }
  update(0);
  return { update };
}
