import * as T from 'three';
import { box, cylinder, sphere, beam, tube, sign, mat } from './geometry.js';

const STREET_Y = 6.25;
const TAU = Math.PI * 2;

function landmark(street, name, x, width, topY) {
  const group = new T.Group();
  group.name = name;
  group.position.set(x, STREET_Y, -7);
  // Keep inspection metadata on the group: the caller merges its static meshes.
  group.userData = { landmark: name, footprint: [width, 5.7], streetY: STREET_Y, maxTopY: topY };
  street.add(group);
  return group;
}

function mesh(parent, geometry, material) {
  const object = new T.Mesh(geometry, material);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}

// All custom surfaces have the same position/normal/uv attributes as the helpers,
// so they can join the street's material batches without a special render path.
function patch(parent, material, point, columns, rows, reverse = false) {
  const positions = [], uvs = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      positions.push(...point(i / columns, j / rows));
      uvs.push(i / columns, j / rows);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1;
      indices.push(...(reverse ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}

function extrude(parent, material, shape, z, depth) {
  const object = mesh(parent, new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: false, curveSegments: 12, steps: 1,
  }), material);
  object.position.z = z;
  return object;
}

function archPath(x, bottom, width, height) {
  const r = width / 2, spring = bottom + height - r;
  const path = new T.Path();
  path.moveTo(x - r, bottom);
  path.lineTo(x + r, bottom);
  path.lineTo(x + r, spring);
  path.absarc(x, spring, r, 0, Math.PI, false);
  path.lineTo(x - r, bottom);
  return path;
}

function archTrim(parent, material, x, bottom, width, height, z, radius = .055) {
  const r = width / 2, spring = bottom + height - r;
  beam(parent, material, [x - r, bottom, z], [x - r, spring, z], radius);
  beam(parent, material, [x + r, bottom, z], [x + r, spring, z], radius);
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const angle = Math.PI * i / 12;
    points.push([x + r * Math.cos(angle), spring + r * Math.sin(angle), z]);
  }
  tube(parent, material, points, radius);
}

function buildStPauls(street) {
  const g = landmark(street, 'st-pauls', -12.7, 6.3, 17.5);
  const stone = mat('#b5aa8d', .94), pale = mat('#d6c7a7', .86);
  const worn = mat('#91866e', .95), shadow = mat('#575b50', .95);
  box(g, worn, 0, .07, 0, 6.3, .14, 5.7);

  // An open archaeological court, not a complete church volume or a roof.
  box(g, stone, 0, .155, -.45, 4.65, .03, 3.95);
  for (const x of [-2.75, 2.75]) {
    box(g, worn, x, .26, -.45, .23, .24, 3.7);
    for (let i = 0; i < 4; i++) {
      box(g, i % 2 ? stone : worn, x, .43, -2.05 + i * .87, .27, .17 + (i % 2) * .14, .53);
    }
  }
  for (let i = 0; i < 6; i++) box(g, worn, 0, .178, -2.25 + i * .58, 4.4, .012, .018);
  box(g, worn, 0, .24, -2.6, 5.55, .2, .24);

  // Eight full-width stone treads reach the pavement without exceeding the lot.
  for (let i = 0; i < 8; i++) {
    const front = 2.85 - i * .125, back = 1.6;
    const height = .14 + (i + 1) * .12;
    box(g, i % 2 ? stone : pale, 0, height / 2, (front + back) / 2, 6.2 - i * .035, height, front - back);
  }
  const faceZ = 1.93;
  const outline = new T.Shape();
  const profile = [
    [-2.94, 1.1], [2.94, 1.1], [2.94, 3.55], [2.7, 3.55],
    [2.7, 5.7], [2.2, 5.7], [2.2, 7.45], [1.53, 7.45],
    [1.53, 8.88], [.83, 8.88], [0, 10.03], [-.83, 8.88],
    [-1.53, 8.88], [-1.53, 7.45], [-2.2, 7.45], [-2.2, 5.7],
    [-2.7, 5.7], [-2.7, 3.55], [-2.94, 3.55],
  ];
  outline.moveTo(...profile[0]);
  for (const p of profile.slice(1)) outline.lineTo(...p);
  outline.lineTo(...profile[0]);
  for (const x of [-1.85, 0, 1.85]) outline.holes.push(archPath(x, 1.13, x === 0 ? 1.02 : .65, x === 0 ? 1.98 : 1.65));
  outline.holes.push(archPath(0, 3.88, .82, 1.44));
  outline.holes.push(archPath(0, 6.01, .62, 1.05));
  extrude(g, stone, outline, 1.59, .34);

  // Five narrowing orders, strongly projecting cornices, paired pilasters.
  const tiers = [
    [1.13, 3.55, 5.95, [-2.65, -1.25, 1.25, 2.65]],
    [3.68, 5.7, 5.49, [-2.39, -.89, .89, 2.39]],
    [5.84, 7.45, 4.55, [-1.94, -.66, .66, 1.94]],
    [7.59, 8.88, 3.23, [-1.3, 1.3]],
  ];
  for (const [bottom, top, width, columns] of tiers) {
    box(g, worn, 0, bottom, 1.79, width, .11, .49);
    box(g, pale, 0, top, 1.8, width + .1, .14, .65);
    box(g, worn, 0, top - .17, 1.81, width - .06, .13, .48);
    box(g, pale, 0, top + .105, 1.8, width + .03, .055, .55);
    for (const x of columns) {
      const height = top - bottom - .4;
      box(g, pale, x, bottom + .14, faceZ + .06, .31, .21, .29);
      cylinder(g, pale, x, bottom + .26 + height / 2, faceZ + .06, .105, height, 10, .085);
      box(g, pale, x, top - .22, faceZ + .06, .34, .14, .33);
      for (const dx of [-.13, .13]) sphere(g, worn, x + dx, top - .21, faceZ + .21, .055);
    }
    for (let x = -width / 2 + .21; x < width / 2; x += .24) box(g, pale, x, top - .13, 2.066, .08, .095, .095);
  }
  for (const x of [-1.85, 0, 1.85]) archTrim(g, pale, x, 1.14, x === 0 ? 1.12 : .75, x === 0 ? 2.07 : 1.74, 2.015, .06);
  archTrim(g, pale, 0, 3.85, .94, 1.58, 2.025);
  archTrim(g, pale, 0, 5.99, .76, 1.2, 2.025);

  // Recessed sculptural niches and small stone saints, rather than flat labels.
  for (const [x, bottom, height] of [[-1.63, 3.97, 1.13], [1.63, 3.97, 1.13], [-1.28, 6.02, .98], [1.28, 6.02, .98], [0, 7.76, .91]]) {
    const niche = new T.Shape();
    niche.moveTo(x - .24, bottom);
    niche.lineTo(x + .24, bottom);
    niche.lineTo(x + .24, bottom + height - .24);
    niche.absarc(x, bottom + height - .24, .24, 0, Math.PI, false);
    niche.lineTo(x - .24, bottom);
    extrude(g, shadow, niche, faceZ + .006, .012);
    archTrim(g, pale, x, bottom, .57, height + .07, 2.015, .045);
    cylinder(g, pale, x, bottom + .31, 2.015, .13, .42, 8, .065);
    sphere(g, pale, x, bottom + .63, 2.022, .092, .88, 1.1, .8);
    beam(g, pale, [x - .13, bottom + .44, 2.02], [x + .12, bottom + .41, 2.02], .045);
    box(g, pale, x, bottom - .015, 2.04, .48, .09, .28);
  }

  for (const [y, outer, inner] of [[5.85, 2.67, 2.23], [7.58, 2.2, 1.58], [8.98, 1.52, .81]]) {
    for (const side of [-1, 1]) {
      tube(g, pale, [[side * outer, y - .08, 1.99], [side * (outer + .03), y + .26, 1.99],
        [side * (inner + .12), y + .35, 1.99], [side * inner, y + .81, 1.99]], .074);
      sphere(g, pale, side * outer, y + .01, 2, .115, 1, 1, .6);
    }
  }
  beam(g, pale, [-.94, 8.91, 1.99], [0, 10.12, 1.99], .085);
  beam(g, pale, [0, 10.12, 1.99], [.94, 8.91, 1.99], .085);
  sphere(g, pale, 0, 9.34, 2.025, .26, .72, 1, .32);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    beam(g, pale, [.29 * Math.cos(a), 9.34 + .29 * Math.sin(a), 2.04],
      [.38 * Math.cos(a), 9.34 + .38 * Math.sin(a), 2.04], .025);
  }
  box(g, pale, 0, 10.22, 1.8, .42, .21, .48);
  box(g, pale, 0, 10.73, 1.82, .11, .89, .13);
  box(g, pale, 0, 10.86, 1.82, .55, .11, .13);
  return g;
}

function interpolateProfile(t, points) {
  for (let i = 1; i < points.length; i++) {
    if (t <= points[i][0]) {
      const [a, av] = points[i - 1], [b, bv] = points[i];
      const f = (t - a) / (b - a);
      return av + (bv - av) * f;
    }
  }
  return points[points.length - 1][1];
}

function buildLisboa(street) {
  const g = landmark(street, 'lisboa', 8.05, 7.3, 25);
  const bronze = mat('#8f622a', .37, .72), gold = mat('#d4a748', .31, .68);
  const edging = mat('#f3cc70', .3, .6, '#d29b39', .14);
  const dark = mat('#332d25', .34, .6), glass = mat('#676c58', .27, .63);
  const lights = [mat('#e2c775', .35, .45, '#e5b44a', .42), mat('#ab8040', .34, .58, '#c99535', .12), glass];
  const plinth = cylinder(g, dark, 0, .11, 0, 3.58, .22, 48);
  plinth.scale.z = .76;
  const base = mesh(g, new T.SphereGeometry(1, 40, 24), bronze);
  base.position.set(0, 1.78, 0);
  base.scale.set(3.48, 1.62, 2.55);
  for (const latitude of [-.55, -.12, .35, .77]) {
    const radius = Math.sqrt(1 - latitude * latitude), points = [];
    for (let i = 0; i <= 40; i++) {
      const a = i * TAU / 40;
      points.push([3.49 * radius * Math.sin(a), 1.78 + 1.63 * latitude, 2.56 * radius * Math.cos(a)]);
    }
    tube(g, latitude === -.12 ? dark : edging, points, latitude === -.12 ? .07 : .032);
  }
  for (let i = 0; i < 20; i++) {
    const points = [], a = i * TAU / 20;
    for (let j = 0; j <= 12; j++) {
      const latitude = -.9 + j * 1.78 / 12, radius = Math.sqrt(1 - latitude * latitude);
      points.push([3.49 * radius * Math.sin(a + latitude * .22), 1.78 + 1.63 * latitude, 2.56 * radius * Math.cos(a + latitude * .22)]);
    }
    tube(g, gold, points, .029);
  }

  // A pinched waist opens into a broad, pointed lotus fan. The front and back
  // surfaces meet along the petal silhouette rather than using a box tower.
  const widths = [[0, .94], [.18, .77], [.36, 1.12], [.55, 1.93], [.78, 3.04], [.94, 3.48], [1, 3.39]];
  const depths = [[0, .64], [.18, .53], [.42, .92], [.7, 1.35], [.86, 1.17], [1, 0]];
  function petal(u, t, side, offset = 0) {
    const crown = 18.38 - 2.58 * Math.pow(Math.abs(u), 1.6);
    return [u * interpolateProfile(t, widths), 3.07 + t * (crown - 3.07),
      side * (interpolateProfile(t, depths) * Math.sqrt(Math.max(0, 1 - u * u)) + offset)];
  }
  for (const side of [-1, 1]) {
    patch(g, gold, (u, t) => petal(u * 2 - 1, t, side), 40, 30, side < 0);
    for (let i = 0; i <= 14; i++) {
      const u = -1 + i / 7, points = [];
      for (let j = 0; j <= 24; j++) points.push(petal(u, j / 24, side, .034));
      tube(g, i % 2 ? bronze : edging, points, i % 2 ? .031 : .058);
    }
    // Inlaid staggered light cells follow the curved gold skin, including its
    // taper; no floating rectangular windows outside the fan silhouette.
    for (let row = 0; row < 30; row++) {
      const t = .095 + row * .028;
      for (let col = 0; col < 20; col++) {
        const u = -.94 + col * .098 + (row % 2) * .018;
        if (u > .96) continue;
        const material = lights[(row * 7 + col * 3 + Math.floor(col / 3)) % lights.length];
        patch(g, material, (a, b) => petal(u + (a - .5) * .055, t + (b - .5) * .012, side, .019), 1, 1, side < 0);
      }
    }
    const rim = [];
    for (let i = 0; i <= 32; i++) rim.push(petal(-1 + i / 16, 1, side, .025));
    tube(g, edging, rim, .065);
  }
  cylinder(g, bronze, 0, 3.15, 0, .89, .53, 20, .93);
  box(g, dark, 0, .72, 2.35, 2.72, 1.08, .28);
  for (const x of [-.85, 0, .85]) {
    box(g, glass, x, .73, 2.505, .65, .91, .025);
    box(g, edging, x - .36, .75, 2.545, .065, 1.02, .075);
  }
  box(g, bronze, 0, 1.62, 2.36, 3.34, .91, .2);
  sign(g, '新葡京意象', 0, 1.62, 2.47, 3.12, .78, { bg: '#44331e', color: '#ffe3a1', sub: 'LISBOA', glow: .38 });
  return g;
}

function buildScienceCentre(street) {
  const g = landmark(street, 'science-centre', 14.1, 4.3, 13.5);
  const silver = mat('#b4c4c9', .43, .66), bright = mat('#d4e0df', .38, .7);
  const seam = mat('#687e88', .5, .64), glass = mat('#345b68', .29, .63);
  const pale = mat('#9daaa8', .8), illuminated = mat('#aed5df', .37, .35, '#91c7d8', .22);
  box(g, pale, 0, .08, 0, 4.3, .16, 5.7);
  const skirt = cylinder(g, seam, 0, .22, -.9, 1.54, .15, 40);
  skirt.scale.z = 1.04;

  const inclined = new T.Group();
  inclined.name = 'inclined-silver-cone';
  inclined.position.set(-.45, 3.62, -.9);
  inclined.rotation.z = .14;
  g.add(inclined);
  cylinder(inclined, silver, 0, 0, 0, 1.42, 6.65, 48, .49);
  const radiusAt = y => 1.42 + ((y + 3.325) / 6.65) * (.49 - 1.42);
  for (let i = 1; i < 16; i++) {
    const y = -3.325 + i * 6.65 / 16;
    cylinder(inclined, i % 4 === 0 ? seam : bright, 0, y, 0, radiusAt(y) + .008, i % 4 === 0 ? .036 : .018, 48);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14;
    beam(inclined, seam, [1.426 * Math.sin(a), -3.305, 1.426 * Math.cos(a)],
      [.496 * Math.sin(a), 3.305, .496 * Math.cos(a)], .012, 5);
  }
  cylinder(inclined, seam, 0, 3.34, 0, .52, .09, 40);
  cylinder(inclined, glass, 0, 3.395, 0, .425, .025, 32);
  cylinder(inclined, bright, 0, 3.46, 0, .095, .12, 16, .06);

  // A separate low planetarium dome occupies the front of the same small lot.
  const domeX = .62, domeZ = 1.43;
  const base = cylinder(g, seam, domeX, .23, domeZ, 1.34, .14, 40);
  base.scale.z = .86;
  patch(g, silver, (u, v) => {
    const a = u * TAU, latitude = v * Math.PI / 2;
    return [domeX + 1.31 * Math.cos(latitude) * Math.sin(a), .3 + .92 * Math.sin(latitude),
      domeZ + 1.12 * Math.cos(latitude) * Math.cos(a)];
  }, 40, 14);
  for (const latitude of [.27, .55, .82]) {
    const angle = latitude * Math.PI / 2, points = [];
    for (let i = 0; i <= 32; i++) {
      const a = i * TAU / 32;
      points.push([domeX + 1.318 * Math.cos(angle) * Math.sin(a), .3 + .929 * Math.sin(angle),
        domeZ + 1.128 * Math.cos(angle) * Math.cos(a)]);
    }
    tube(g, bright, points, .012);
  }
  box(g, glass, .45, .53, .4, 1.2, .5, .45);
  box(g, seam, .5, .58, 2.55, 1.36, .51, .09);
  sign(g, '科學館', .5, .59, 2.604, 1.2, .4, { bg: '#34545e', color: '#d2e9e6', glow: .2 });
  for (const x of [-1.5, -1.12]) cylinder(g, illuminated, x, .36, 2.24, .048, .41, 8);
  return g;
}

/** Add three independent, static artistic miniatures to the back building row. */
export function buildLandmarks(street) {
  return {
    stPauls: buildStPauls(street),
    lisboa: buildLisboa(street),
    scienceCentre: buildScienceCentre(street),
  };
}
