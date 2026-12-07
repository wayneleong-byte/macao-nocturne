import * as T from 'three';
import { mat, box, cylinder, sphere, beam, tube, sign, batch } from './geometry.js';
import { LOOP, mod, smooth } from './timeline.js';
import { airportState, AIRPORT_LAYOUT } from './airport-motion.js';

function group(parent, name) {
  const g = new T.Group(); g.name = name; parent.add(g); return g;
}
function palette() {
  return {
    base: mat('#143442', .8), water: mat('#256977', .24, .38), ripple: mat('#4d9399', .3, .35),
    rock: mat('#687b7c', .94), concrete: mat('#a8b0a9', .88), asphalt: mat('#384951', .9),
    apron: mat('#77898c', .85), line: mat('#f4e8c6', .75), yellow: mat('#e3b45f', .65),
    red: mat('#bb4e4d', .5, .1), teal: mat('#297c82', .35, .3), white: mat('#e4e9e5', .42, .25),
    silver: mat('#b8c7c9', .3, .68), steel: mat('#5b7077', .34, .65), dark: mat('#24363f', .72),
    glass: mat('#365c69', .18, .55), wood: mat('#b59774', .78), skin: mat('#d6b49b', .8),
    warm: mat('#f0d5a0', .35, .1, '#ffbd74', 1.4),
    blue: mat('#7badff', .35, .1, '#3d84ff', 2.4),
    green: mat('#72cead', .3, .1, '#40c19e', 1.3),
  };
}

// Thin closed polygons, not rectangular stand-ins, make the swept wings legible.
function polygon(parent, material, points, depth = .07) {
  const shape = new T.Shape();
  shape.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) shape.lineTo(...points[i]);
  shape.lineTo(...points[0]);
  const geometry = new T.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: false });
  const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function wing(parent, material, points, y, depth = .065) {
  const mesh = polygon(parent, material, points.map(([x, z]) => [x, -z]), depth);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; return mesh;
}
function aircraft(parent, p, name) {
  const root = group(parent, name), attitude = group(root, 'aircraft-attitude');
  const hull = group(attitude, 'airframe'), gear = group(attitude, 'retractable-gear');
  const profile = [[.012, -2.85], [.07, -2.6], [.2, -2.1], [.33, -1.5], [.37, -.8],
    [.37, 1.45], [.34, 1.9], [.27, 2.25], [.16, 2.58], [.065, 2.77], [.008, 2.84]];
  const fuselage = new T.Mesh(new T.LatheGeometry(profile.map(v => new T.Vector2(...v)), 24), p.white);
  fuselage.rotation.x = Math.PI / 2; fuselage.castShadow = true; hull.add(fuselage);
  sphere(hull, p.teal, 0, -.23, -.1, 1, .28, .14, 2.05);
  for (const side of [-1, 1]) {
    wing(hull, p.silver, [[side * .27, .65], [side * 2.62, -.75], [side * 2.65, -1.04], [side * .3, -.8]], -.14);
    wing(hull, p.teal, [[side * 2.44, -.68], [side * 2.63, -.76], [side * 2.65, -1.04], [side * 2.45, -.98]], -.06);
    beam(hull, p.red, [side * 2.63, -.09, -.93], [side * 2.66, .24, -1.03], .04);
    wing(hull, p.white, [[side * .12, -1.9], [side * 1.08, -2.38], [side * 1.1, -2.65], [side * .08, -2.49]], .12, .05);
    box(hull, p.red, side * .369, -.07, .04, .017, .065, 3.15);
    for (let j = 0; j < 13; j++) sphere(hull, p.dark, side * .357, .14, -1.25 + j * .224, .037, .34, .92, 1.15);
    // Cockpit glazing follows the tapered nose rather than a boxy black cap.
    for (let j = 0; j < 3; j++) {
      const cockpit = box(hull, p.glass, side * (.255 - j * .045), .17, 2.05 + j * .14, .04, .13, .17, .02);
      cockpit.rotation.y = side * -.32;
    }
    const engine = cylinder(hull, p.white, side * .98, -.28, .18, .24, .88, 18, .22);
    engine.rotation.x = Math.PI / 2;
    const intake = cylinder(hull, p.dark, side * .98, -.28, .63, .186, .022, 18);
    intake.rotation.x = Math.PI / 2;
    sphere(hull, p.steel, side * .98, -.28, .651, .082, 1, 1, .6);
    box(hull, p.silver, side * .98, -.11, .03, .1, .24, .44);
    const exhaust = cylinder(hull, p.dark, side * .98, -.28, -.274, .15, .035, 14);
    exhaust.rotation.x = Math.PI / 2;
    for (const z of [1.66, -1.42]) {
      box(hull, p.silver, side * .372, .065, z, .015, .35, .16);
      box(hull, p.white, side * .382, .065, z, .012, .29, .12);
    }
    sign(hull, 'MACAO', side * .382, .04, .64, .95, .18,
      { bg: '#e4e9e5', color: '#286d76', glow: 0, rotate: side * Math.PI / 2 });
  }
  const fin = polygon(hull, p.red, [[-2.68, .12], [-2.51, 1.34], [-2.12, 1.38], [-1.24, .12]], .09);
  fin.rotation.y = -Math.PI / 2; fin.position.x = .045;
  const finStripe = polygon(hull, p.teal, [[-2.52, .32], [-2.37, 1.22], [-2.2, 1.24], [-1.64, .32]], .012);
  finStripe.rotation.y = -Math.PI / 2; finStripe.position.x = .057;
  // Original Macau-inspired colors only; not an airline's logo or exact livery.
  for (const [x, z] of [[-.38, -.55], [.38, -.55], [0, 1.77]]) {
    cylinder(gear, p.steel, x, -.43, z, .027, .29, 7);
    for (const dx of [-.065, .065]) {
      const wheel = cylinder(gear, p.dark, x + dx, -.58, z, .12, .08, 12);
      wheel.rotation.z = Math.PI / 2;
    }
  }
  sphere(hull, p.red, -2.66, -.04, -.99, .045);
  sphere(hull, p.green, 2.66, -.04, -.99, .045);
  const flashMaterial = new T.MeshStandardMaterial({ color: '#ffe5d2', emissive: '#ffbd94', emissiveIntensity: 2 });
  const strobes = group(attitude, 'aircraft-navigation-lights');
  sphere(strobes, flashMaterial, 0, .4, .25, .055);
  sphere(strobes, flashMaterial, 0, .11, -2.82, .05);
  batch(hull); batch(gear); batch(strobes);
  return { root, attitude, gear, flashMaterial };
}

function shoreAndRunway(staticRoot, p) {
  const g = staticRoot;
  box(g, p.base, 0, -2, 0, 50, 4, 34, .35);
  box(g, p.water, 0, -.045, 0, 49.8, .09, 33.8, .18);
  // Shore slab and runway island: the channel between them stays visibly open.
  box(g, p.rock, 0, -.55, -6.45, 44.7, 1.6, 14.1, .35);
  box(g, p.apron, 0, .44, -6.5, 44, .32, 14, .18);
  box(g, p.rock, 0, -.65, 8, 46.7, 1.7, 6.3, .45);
  box(g, p.concrete, 0, .36, 8, 46.1, .3, 5.8, .16);
  box(g, p.asphalt, 0, .535, 8, 46, .13, 5.6);
  for (const z of [5.5, 10.5]) box(g, p.line, 0, .612, z, 44.8, .018, .045);
  for (let x = -18; x <= 18; x += 2.4) box(g, p.line, x, .617, 8, 1.16, .022, .11);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) box(g, p.line, side * 20.9, .618, 6.15 + i * .62, 1.4, .023, .31);
    for (const z of [6.35, 9.65]) box(g, p.line, side * 16, .619, z, 1.75, .024, .48);
    const number = sign(g, side < 0 ? '16' : '34', side * 18.7, .632, 8, 1.1, .85,
      { bg: '#384951', color: '#eee9d5', glow: 0 });
    number.rotation.set(-Math.PI / 2, 0, side * Math.PI / 2);
    // Tiny compressed approach gantries remain within the 50-unit-wide model.
    for (let i = 0; i < 4; i++) {
      const x = side * (23.35 + i * .43);
      beam(g, p.steel, [x, -.2, 7.1], [x, .4, 7.1], .035);
      beam(g, p.steel, [x, .4, 7.1], [x, .4, 8.9], .035);
      for (const z of [7.2, 8, 8.8]) sphere(g, p.warm, x, .46, z, .055);
    }
  }
  for (let x = -22; x <= 22; x += 1.1) {
    for (const z of [5.36, 10.64]) sphere(g, p.warm, x, .68, z, .045);
    for (const z of [4.96, 11.04]) {
      const stone = sphere(g, p.rock, x, -.03, z, .3, 1.5, .7, .85);
      stone.rotation.y = x * 1.2;
    }
  }
  for (const x of [-15, 15]) {
    box(g, p.concrete, x, .29, 2.9, 6.6, .4, 5.8);
    box(g, p.asphalt, x, .55, 2.9, 6.25, .1, 5.8);
    for (const side of [-1, 1]) {
      box(g, p.line, x + side * 3.05, .615, 2.9, .05, .025, 5.8);
      for (let z = .7; z <= 5; z += 1.05) sphere(g, p.blue, x + side * 3.15, .69, z, .055);
      for (const z of [1, 3, 5]) cylinder(g, p.concrete, x + side * 2.1, -.47, z, .24, 1.25, 8);
    }
    box(g, p.yellow, x, .624, 2.7, .06, .025, 5.3);
  }
  // Centerline arcs match the exact radius-three route in airport-motion.js.
  for (const [cx, cz, start] of [[12, 5, 0], [12, 0, Math.PI / 2], [-12, 0, Math.PI], [-12, 5, 3 * Math.PI / 2]]) {
    const points = [];
    for (let j = 0; j <= 12; j++) {
      const a = start + j / 12 * Math.PI / 2;
      points.push([cx + 3 * Math.sin(a), .628, cz + 3 * Math.cos(a)]);
    }
    tube(g, p.yellow, points, .027);
  }
  box(g, p.yellow, 0, .621, -3, 24, .018, .055);
  for (const x of [-15, 15]) {
    for (const z of [.8, 1.0]) box(g, p.yellow, x, .624, z, 5.7, .022, .07);
  }
  // Baggage service lane is behind all swept wing tips, never across taxi routes.
  for (let x = -11; x < 11; x += 1.3) box(g, p.line, x, .618, -6.4, .6, .018, .035);
  for (const [x, z, width, depth] of [[0, -3, 7, 5.6], [-19, -7, 4.7, 5.4], [19, -7, 4.7, 5.4]]) {
    for (const side of [-1, 1]) {
      box(g, p.yellow, x + side * width / 2, .616, z, .05, .022, depth);
      box(g, p.yellow, x, .616, z + side * depth / 2, width, .022, .05);
    }
  }
  // A shoreline service road, black taxis with cream roofs, and small palms.
  box(g, p.asphalt, 0, .17, -14.75, 44, .24, 2.6, .15);
  for (let x = -20; x < 20; x += 2.8) box(g, p.line, x, .304, -14.75, 1.3, .018, .055);
  for (const x of [-9, -4, 1, 6]) {
    const taxi = group(g, 'macao-taxi'); taxi.position.set(x, .3, -15.25);
    box(taxi, p.dark, 0, .28, 0, 1.7, .37, .75, .1);
    box(taxi, p.line, -.12, .59, 0, .9, .32, .67, .08);
    box(taxi, p.glass, -.12, .58, .34, .75, .21, .016);
    box(taxi, p.yellow, -.12, .78, 0, .25, .08, .18);
    for (const dx of [-.55, .55]) for (const dz of [-.35, .35]) {
      const wheel = cylinder(taxi, p.dark, dx, .16, dz, .15, .11, 9); wheel.rotation.x = Math.PI / 2;
    }
  }
  for (const x of [-21, -14, 14, 21]) {
    cylinder(g, p.wood, x, 1, -13.25, .085, 1.6, 7, .055);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3;
      beam(g, p.teal, [x, 1.85, -13.25], [x + .75 * Math.cos(a), 1.45, -13.25 + .7 * Math.sin(a)], .075, 6);
    }
  }
}

function terminal(g, p) {
  box(g, p.concrete, 0, .7, -9.6, 26.2, .2, 5.3);
  box(g, p.wood, 0, .82, -9.6, 25.4, .045, 5.1);
  box(g, p.dark, 0, 2.05, -12.17, 26, 2.5, .14);
  for (let x = -12; x <= 12; x += 1.5) {
    box(g, p.glass, x, 2.05, -12.07, 1.38, 2.2, .06);
    box(g, p.silver, x - .72, 2.05, -12.01, .055, 2.35, .065);
  }
  for (const x of [-12.8, 12.8]) {
    box(g, p.glass, x, 2.03, -9.6, .09, 2.3, 5.1);
    for (let z = -12; z <= -7; z += 1.05) box(g, p.silver, x, 2.1, z, .15, 2.6, .065);
  }
  // Shallow arched silver roof: rear 65% remains, front reveals the warm hall.
  const roofY = z => 3.35 + 1.35 * Math.sin((z + 12.3) / 5.4 * Math.PI);
  for (let z = -12.3; z < -8.2; z += .205) {
    const next = z + .205, mid = (z + next) / 2;
    const panel = box(g, p.silver, 0, roofY(mid), mid, 27.1, .095, .218);
    panel.rotation.x = -Math.atan2(roofY(next) - roofY(z), .205);
  }
  for (let x = -13; x <= 13; x += 2.6) {
    const points = [];
    for (let i = 0; i <= 16; i++) { const z = -12.3 + 5.4 * i / 16; points.push([x, roofY(z) + .055, z]); }
    tube(g, p.steel, points, .045);
    cylinder(g, p.silver, x, 2.03, -7, .06, 2.5, 8);
  }
  box(g, p.silver, 0, 3.42, -6.94, 27, .15, .12);
  box(g, p.warm, 0, 3.23, -7.04, 25.5, .065, .09);
  sign(g, '澳門國際機場', 0, 3.89, -8.16, 9.3, .9,
    { bg: '#29454f', color: '#f4e5c6', sub: 'MACAU INTERNATIONAL AIRPORT', glow: .45 });
  // Check-in desks, conveyor belts, monitors, and stanchion queues.
  for (let i = 0; i < 10; i++) {
    const x = -10.8 + i * 2.4;
    box(g, p.white, x, 1.13, -10.8, 1.35, .59, .65, .04);
    box(g, p.teal, x, 1.16, -10.44, 1.15, .36, .03);
    box(g, p.dark, x + .42, .96, -10.09, .46, .19, 1.3);
    box(g, p.warm, x - .2, 1.8, -10.76, .55, .35, .055);
    beam(g, p.steel, [x - .2, 1.42, -10.75], [x - .2, 1.75, -10.75], .025);
    for (const z of [-9.7, -9.05]) {
      cylinder(g, p.steel, x - .5, 1.12, z, .025, .55, 6);
      beam(g, p.red, [x - .5, 1.35, z], [x + .4, 1.35, z], .018);
    }
  }
  for (const x of [-10, -7, 5.8, 9]) {
    for (let j = 0; j < 4; j++) {
      box(g, p.teal, x + j * .44, 1.07, -7.75, .37, .09, .4, .035);
      box(g, p.teal, x + j * .44, 1.29, -7.92, .37, .42, .08, .035);
      beam(g, p.steel, [x + j * .44, .87, -7.77], [x + j * .44, 1.06, -7.77], .025);
    }
  }
  sign(g, '離境 DEPARTURES', -7.4, 2.48, -7.06, 3.1, .48, { bg: '#29454f', color: '#f4dfa9' });
  sign(g, '01  登機閘口', -1.75, 2.49, -7.05, 2.55, .48, { bg: '#29454f', color: '#f4dfa9' });
  sign(g, '抵達 ARRIVALS', 8.5, 2.48, -7.06, 3.1, .48, { bg: '#29454f', color: '#f4dfa9' });
  // Sparse clear glazing preserves the intentionally open front cutaway.
  const clear = new T.MeshStandardMaterial({ color: '#98c6ca', transparent: true, opacity: .18, roughness: .17, metalness: .25, depthWrite: false });
  for (const x of [-11.4, 11.4]) box(g, clear, x, 2.05, -7.02, 2.25, 2.3, .028);
}

function tower(g, p) {
  const x = 18, z = -11.6;
  cylinder(g, p.concrete, x, 3.46, z, .62, 5.72, 10, .43);
  cylinder(g, p.teal, x, 1.05, z, 1.05, .8, 10);
  cylinder(g, p.silver, x, 6.19, z, 1.4, .28, 10, 1.65);
  cylinder(g, p.glass, x, 6.98, z, 1.59, 1.33, 10, 1.44);
  cylinder(g, p.warm, x, 6.41, z, 1.61, .07, 10);
  cylinder(g, p.silver, x, 7.72, z, 1.79, .18, 10, 1.5);
  for (let j = 0; j < 10; j++) {
    const a = j / 10 * Math.PI * 2;
    beam(g, p.silver, [x + 1.56 * Math.sin(a), 6.42, z + 1.56 * Math.cos(a)],
      [x + 1.44 * Math.sin(a), 7.65, z + 1.44 * Math.cos(a)], .04);
  }
  cylinder(g, p.steel, x, 8.28, z, .055, 1.05, 8);
  box(g, p.silver, x + .39, 7.99, z, .7, .12, .18);
}

function jetbridge(parent, p) {
  const bridge = group(parent, 'telescoping-gate-01');
  box(bridge, p.silver, 0, 1.065, .5, .69, .09, 1);
  box(bridge, p.glass, -.33, 1.33, .5, .055, .47, 1);
  box(bridge, p.glass, .33, 1.33, .5, .055, .47, 1);
  box(bridge, p.white, 0, 1.61, .5, .76, .09, 1);
  // Side-only mullions leave a hollow, unobstructed passenger corridor.
  for (let i = 0; i <= 5; i++) {
    for (const side of [-1, 1]) box(bridge, p.silver, side * .33, 1.33, i / 5, .055, .58, .012);
  }
  bridge.position.set(-1.75, 0, -7); batch(bridge);
  return bridge;
}

function tug(parent, p, name) {
  const g = group(parent, name);
  box(g, p.yellow, 0, .22, 0, .42, .31, .7, .045);
  box(g, p.dark, 0, .42, -.11, .31, .13, .24);
  box(g, p.white, 0, .55, -.09, .45, .04, .4);
  for (const x of [-.15, .15]) beam(g, p.steel, [x, .28, -.26], [x, .55, -.26], .018);
  for (const z of [-.24, .23, -.88, -1.38]) for (const x of [-.22, .22]) {
    const wheel = cylinder(g, p.dark, x, .115, z, .1, .07, 8); wheel.rotation.z = Math.PI / 2;
  }
  beam(g, p.steel, [0, .17, -.35], [0, .17, -.77], .03);
  box(g, p.steel, 0, .21, -1.13, .54, .09, .75);
  for (let j = 0; j < 3; j++) box(g, j % 2 ? p.teal : p.wood, (j % 2 - .5) * .2, .37, -.87 - j * .2, .24, .25, .24, .025);
  batch(g); return g;
}

function travellers(parent, p) {
  const count = 42;
  const bodies = new T.InstancedMesh(new T.CylinderGeometry(.071, .085, .23, 7), p.white, count);
  const heads = new T.InstancedMesh(new T.SphereGeometry(.075, 8, 6), p.skin, count);
  const legs = new T.InstancedMesh(new T.BoxGeometry(.048, .2, .055), p.dark, count * 2);
  const bags = new T.InstancedMesh(new T.BoxGeometry(.11, .17, .12), p.teal, count);
  const meshes = [bodies, heads, legs, bags];
  for (const mesh of meshes) {
    parent.add(mesh); mesh.castShadow = true; mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  const colors = ['#dcba91', '#b96559', '#385764', '#6d9796', '#c6c2ad'];
  for (let i = 0; i < count; i++) bodies.setColorAt(i, new T.Color(colors[i % colors.length]));
  const root = new T.Object3D(), local = new T.Object3D(), matrix = new T.Matrix4();
  function part(mesh, i, x, y, z, rotation = 0) {
    local.position.set(x, y, z); local.rotation.set(rotation, 0, 0); local.updateMatrix();
    matrix.multiplyMatrices(root.matrix, local.matrix); mesh.setMatrixAt(i, matrix);
  }
  return t => {
    for (let i = 0; i < count; i++) {
      let x, z, y = .85, heading = 0, walking = false, visibility = 1;
      if (i < 16) {
        const a = t / LOOP * Math.PI * 2 + i / 16 * Math.PI * 2;
        x = 10.5 * Math.sin(a); z = -8.22 + .37 * Math.cos(a);
        heading = Math.atan2(10.5 * Math.cos(a), -.37 * Math.sin(a)); walking = true;
      } else if (i < 36) {
        x = -10.8 + ((i - 16) % 10) * 2.4 + .1;
        z = -9.75 + Math.floor((i - 16) / 10) * .65;
        heading = Math.PI;
      } else {
        const u = (t - 40 - (i - 36) * .6) / 3;
        x = -1.75; z = -7.1 + 3.78 * Math.max(0, Math.min(1, u)); y = 1.11;
        visibility = smooth(u / .08) * smooth((1 - u) / .1); walking = true;
      }
      root.position.set(x, y, z); root.rotation.y = heading;
      root.scale.setScalar(visibility * (.85 + (i % 4) * .035)); root.updateMatrix();
      const gait = walking ? .3 * Math.sin(t * Math.PI * 3 + i) : 0;
      part(bodies, i, 0, .32, 0); part(heads, i, 0, .51, 0);
      part(legs, i * 2, -.04, .105, Math.sin(gait) * .08, gait);
      part(legs, i * 2 + 1, .04, .105, -Math.sin(gait) * .08, -gait);
      part(bags, i, .13, .1, -.11);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  };
}

/** All airport-owned objects (including lights) live beneath the supplied parent. */
export function buildAirport(parent) {
  const p = palette(), root = group(parent, 'macau-airport');
  root.userData.bounds = { min: [-25, -4, -17], max: [25, 9, 17] };
  const statics = group(root, 'airport-static');
  shoreAndRunway(statics, p); terminal(statics, p); tower(statics, p);
  for (const x of [-19, 19]) {
    const parked = aircraft(statics, p, 'parked-aircraft');
    parked.root.position.set(x, .6 + .7 * .67, -7);
    parked.root.rotation.y = Math.PI; parked.root.scale.setScalar(.67);
    // Remote stands have their own fixed, elevated boarding bridges.
    box(statics, p.glass, x < 0 ? -15.8 : 15.8, 1.22, -8.11, 5.7, .45, .62);
    box(statics, p.silver, x < 0 ? -15.8 : 15.8, 1.48, -8.11, 5.8, .075, .72);
    cylinder(statics, p.steel, x < 0 ? -16.8 : 16.8, .8, -8.11, .08, .4, 8);
  }
  // Concrete support at the gate stays north of the baggage circulation lane.
  cylinder(statics, p.steel, -1.75, .79, -5.68, .09, .38, 8);
  for (const x of [-21, 21]) {
    cylinder(statics, p.steel, x, 2.3, -1.1, .055, 3.4, 8);
    box(statics, p.warm, x, 4.02, -1.1, .8, .13, .35);
  }
  // Small buoys occupy only open sea, outside both approach corridors.
  for (const [x, z, material] of [[-18, 14.2, p.red], [18, 14.8, p.green], [4, 14.9, p.warm]]) {
    cylinder(statics, p.steel, x, .08, z, .26, .18, 10);
    cylinder(statics, material, x, .34, z, .1, .4, 8, .055);
    sphere(statics, material, x, .59, z, .085);
  }
  batch(statics);
  const ripples = group(root, 'water-ripples');
  for (let i = 0; i < 95; i++) {
    const x = Math.sin(i * 7.31) * 23.7, z = Math.cos(i * 3.47) * 15.8;
    const onShore = Math.abs(x) < 22.7 && z < .9;
    const onRunway = Math.abs(x) < 23.8 && z > 4.65 && z < 11.4;
    const onBridge = Math.abs(Math.abs(x) - 15) < 3.6 && z > 0 && z < 5.3;
    if (onShore || onRunway || onBridge) continue;
    box(ripples, p.ripple, x, .025, z, .35 + (i % 7) * .19, .012, .035);
  }
  batch(ripples);
  const bridge = jetbridge(root, p);
  const active = aircraft(root, p, 'active-aircraft');
  const baggage = [tug(root, p, 'baggage-tug-a'), tug(root, p, 'baggage-tug-b')];
  const updateTravellers = travellers(group(root, 'airport-travellers'), p);
  const beaconMaterial = new T.MeshStandardMaterial({ color: '#ed8177', emissive: '#ff5f4d', emissiveIntensity: 2 });
  const beacon = sphere(root, beaconMaterial, 18, 8.86, -11.6, .12);
  beacon.name = 'tower-beacon';
  const beaconLight = new T.PointLight('#fa7962', 1.2, 4, 1.5);
  beaconLight.position.set(18, 8.86, -11.6); root.add(beaconLight);
  for (const x of [-8, 7]) {
    const light = new T.PointLight('#ffca89', 12, 13, 1.3);
    light.position.set(x, 2.55, -8.7); root.add(light);
  }
  const apronLight = new T.PointLight('#c3e2e4', 10, 21, 1.3);
  apronLight.position.set(0, 6, -3); root.add(apronLight);

  function update(time) {
    const t = mod(Number.isFinite(time) ? time : 0, LOOP), state = airportState(t);
    active.root.position.set(state.x, state.y, state.z);
    active.root.rotation.y = state.heading; active.attitude.rotation.x = -state.pitch;
    active.root.visible = state.visible;
    active.gear.position.y = (1 - state.gear) * .55;
    active.gear.visible = state.gear > .01;
    active.flashMaterial.emissiveIntensity = 1 + 3 * Math.max(0, Math.sin(t * Math.PI * 2)) ** 14;
    // Extend only once stopped; retract completely before any departure motion.
    const extension = smooth((t - 38) / 1.5) * (1 - smooth((t - 46) / 1.5));
    bridge.scale.z = 1.2 + 2.43 * extension;
    updateTravellers(t);
    for (let i = 0; i < baggage.length; i++) {
      const a = t / 36 * Math.PI * 2 + i * Math.PI;
      // Turns happen beyond the terminal ends, leaving trailer swing clearance.
      const x = 14.6 * Math.sin(a), z = -6.36 + .19 * Math.cos(a);
      baggage[i].position.set(x, AIRPORT_LAYOUT.deckY, z);
      baggage[i].rotation.y = Math.atan2(14.6 * Math.cos(a), -.19 * Math.sin(a));
      baggage[i].scale.setScalar(.57);
    }
    ripples.position.y = Math.sin(t * Math.PI / 6) * .008;
    ripples.position.x = Math.sin(t * Math.PI / 18) * .12;
    const pulse = Math.max(0, Math.cos(t * Math.PI)) ** 10;
    beaconMaterial.emissiveIntensity = .7 + pulse * 3.2;
    beaconLight.intensity = .5 + pulse * 2;
    return { primary: state.primary, secondary: state.secondary, progress: state.progress,
      traffic: null, activity: state.activity };
  }
  update(0);
  return { update };
}
