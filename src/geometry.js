import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 9274;
export function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
export const range = (a, b) => a + random() * (b - a);
const materials = new Map();
export function mat(color, roughness = .7, metalness = 0, emissive = 0, intensity = 0) {
  const key = `${color}/${roughness}/${metalness}/${emissive}/${intensity}`;
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity: intensity }));
  return materials.get(key);
}
export function noiseTexture(base, style = 'concrete') {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, 512, 512);
  const image = c.getImageData(0, 0, 512, 512);
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (random() - .5) * (style === 'soil' ? 65 : 28);
    for (let k = 0; k < 3; k++) image.data[i + k] += noise;
  }
  c.putImageData(image, 0, 0);
  if (style === 'brick') {
    c.strokeStyle = '#252a2b'; c.lineWidth = 3;
    for (let y = 0; y < 512; y += 32) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke();
      for (let x = (y / 32 % 2) * -32; x < 512; x += 64) { c.strokeRect(x, y, 64, 32); c.fillStyle = `rgba(0,0,0,${random() * .16})`; c.fillRect(x + 3, y + 3, 59, 27); }
    }
  }
  if (style === 'tiles') {
    c.strokeStyle = '#354244'; c.lineWidth = 2;
    for (let i = 0; i < 512; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); }
  }
  if (style === 'calcada') {
    for (let y = 0; y < 512; y += 8) for (let x = 0; x < 512; x += 8) {
      const wave = Math.sin(x / 512 * Math.PI * 4) * 20;
      const band = ((y + wave + 512) % 128) < 36;
      c.fillStyle = band ? '#303c3c' : ['#d3cdb9', '#bfbda9', '#ded9c6'][Math.floor(random() * 3)];
      c.fillRect(x + .6, y + .6, 6.8, 6.8);
    }
  }
  if (style === 'soil') {
    for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${random() > .5 ? '163,132,100' : '15,22,23'},${range(.05, .25)})`; c.fillRect(range(0, 512), range(0, 512), range(5, 100), range(1, 4)); }
  }
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  return tex;
}
export function surface(base, style, repeats = [1, 1], roughness = .8, metalness = 0) {
  const texture = noiseTexture(base, style); texture.repeat.set(...repeats);
  return new T.MeshStandardMaterial({ map: texture, bumpMap: texture, bumpScale: style === 'soil' ? .11 : .022, roughness, metalness });
}
export function box(parent, material, x, y, z, w, h, d, round = 0) {
  const geo = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new T.BoxGeometry(w, h, d);
  const mesh = new T.Mesh(geo, material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
export function cylinder(parent, material, x, y, z, radius, height, segments = 10, top = radius) {
  const m = new T.Mesh(new T.CylinderGeometry(top, radius, height, segments), material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export function sphere(parent, material, x, y, z, r, sx = 1, sy = 1, sz = 1) {
  const m = new T.Mesh(new T.SphereGeometry(r, 10, 7), material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m;
}
export function beam(parent, material, a, b, radius = .04, segments = 8) {
  const av = new T.Vector3(...a), bv = new T.Vector3(...b); const delta = bv.clone().sub(av);
  const m = cylinder(parent, material, 0, 0, 0, radius, delta.length(), segments);
  m.position.copy(av).add(bv).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()); return m;
}
export function tube(parent, material, points, radius = .035) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const m = new T.Mesh(new T.TubeGeometry(curve, 24, radius, 6, false), material); parent.add(m); return m;
}
export function sign(parent, text, x, y, z, w, h, options = {}) {
  const { bg = '#14232a', color = '#e9e5cf', sub = '', glow = .3, rotate = 0 } = options;
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.max(128, Math.round(1024 * h / w));
  const c = canvas.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `500 ${Math.min(canvas.height * (sub ? .38 : .52), 140)}px Arial, sans-serif`;
  c.fillText(text, 512, canvas.height * (sub ? .39 : .51), 950);
  if (sub) { c.font = `${canvas.height * .17}px Arial, sans-serif`; c.fillStyle = color; c.globalAlpha = .75; c.fillText(sub, 512, canvas.height * .77, 950); }
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: glow, roughness: .55 }));
  m.position.set(x, y, z); m.rotation.y = rotate; parent.add(m); return m;
}
let glowTexture;
export function glow(parent, color, x, y, z, w, h, opacity = .25, horizontal = true) {
  if (!glowTexture) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); glowTexture = new T.CanvasTexture(canvas);
  }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color, map: glowTexture, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  m.position.set(x, y, z); if (horizontal) m.rotation.x = -Math.PI / 2; parent.add(m); return m;
}
export function batch(group) {
  const buckets = new Map(), remove = [];
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  group.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent || o.userData.dynamic) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []); buckets.get(o.material).push(geo); remove.push(o);
  });
  for (const o of remove) { o.removeFromParent(); o.geometry.dispose(); }
  for (const [material, geos] of buckets) {
    const geometry = mergeGeometries(geos);
    if (!geometry) throw new Error('Incompatible procedural geometry');
    const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); geos.forEach(g => g.dispose());
  }
}
export function rail(parent, y, z, length = 34, axis = 'x') {
  const g = new T.Group(); parent.add(g);
  const steel = mat('#6b787a', .25, .8), concrete = mat('#7b8380');
  for (const z0 of [-.73, .73]) box(g, concrete, 0, y - .025, z0, length, .18, .46);
  box(g, steel, 0, y + .02, 0, length, .12, .09);
  for (const z0 of [-1.13, 1.13]) box(g, steel, 0, y + .07, z0, length, .16, .05);
  g.position.z = z; if (axis === 'z') { g.rotation.y = Math.PI / 2; g.position.z = 0; g.position.x = z; }
  return g;
}
