import * as T from 'three';
import { mat, range, random } from './geometry.js';
import { mod, smooth, pathPosition } from './timeline.js';

export function buildPeople(world, city) {
  const people = [];
  const route = [
    [-14, 6.27, 6.65], [-6.4, 1.93, 6.65], [-8.6, 1.93, 6.65], [-8.6, 1.93, -2.7],
    [-3.2, 1.93, -2.7], [-3.2, 1.93, -.2], [-7.85, 1.93, -.2], [-7.85, 1.93, 1.6],
    [-7.4, 1.93, 1.6], [.5, -2.43, 1.6], [2.1, -2.43, 1.6], [3.8, -2.43, 4.6],
    [1.3, -2.43, 4.6], [.5, -2.43, 3.1], [-7.4, 1.93, 3.1], [-8.55, 1.93, 3.1],
    [-8.55, 1.93, 7.02], [-6.4, 1.93, 7.05], [-14, 6.27, 7.05], [-14.6, 6.27, 7.05], [-14.6, 6.27, 6.65],
  ];
  const segmentLengths = route.map((p, i) => Math.hypot(...p.map((v, axis) => route[(i + 1) % route.length][axis] - v)));
  const walkingLength = segmentLengths.reduce((sum, length, i) => sum + (i === 8 || i === 13 ? 0 : length), 0);
  const durations = segmentLengths.map((length, i) => i === 8 || i === 13 ? 12 : length / walkingLength * 48);
  function commuterPosition(time) {
    let remaining = mod(time, 72);
    for (let i = 0; i < route.length; i++) {
      if (remaining <= durations[i] || i === route.length - 1) {
        const a = route[i], b = route[(i + 1) % route.length], u = remaining / durations[i];
        return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, angle: Math.atan2(b[0] - a[0], b[2] - a[2]) };
      }
      remaining -= durations[i];
    }
  }
  for (let i = 0; i < 26; i++) people.push({ type: 'commuter', offset: i / 26, height: range(.83, 1.08) });
  for (let i = 0; i < 14; i++) people.push({ type: 'crossing', offset: i * .24, lane: .25 + (i % 5) * .52, side: i % 2, height: range(.82, 1.07) });
  for (let i = 0; i < 14; i++) people.push({ type: 'street', offset: i / 14, side: i % 2, height: range(.84, 1.09) });
  for (let i = 0; i < 12; i++) people.push({ type: 'waiting', x: range(-14.4, 14.4), z: range(4.75, 5.4), offset: range(0, 1), height: range(.88, 1.06) });
  for (let i = 0; i < 8; i++) people.push({ type: 'boarding', x: [-5.375, -2.275, 2.275, 5.375][i % 4], offset: Math.floor(i / 4) * .5, exiting: i < 4, height: range(.9, 1.04) });
  for (let i = 0; i < 10; i++) people.push({ type: 'concourse', x: range(5, 14), z: range(-4.1, -.7), offset: i / 10, height: range(.88, 1.05) });
  const n = people.length;
  const jacket = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .92 });
  const skin = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .83 });
  const trouser = mat('#26353b', .9), hair = mat('#272829', 1), shoe = mat('#17242a', .7);
  const meshes = {
    body: new T.InstancedMesh(new T.CylinderGeometry(.135, .16, .36, 7), jacket, n),
    head: new T.InstancedMesh(new T.SphereGeometry(.115, 8, 6), skin, n),
    hair: new T.InstancedMesh(new T.SphereGeometry(.117, 8, 5, 0, Math.PI * 2, 0, Math.PI * .55), hair, n),
    arms: new T.InstancedMesh(new T.CylinderGeometry(.04, .035, .34, 6), jacket, n * 2),
    legs: new T.InstancedMesh(new T.CylinderGeometry(.045, .037, .35, 6), trouser, n * 2),
    feet: new T.InstancedMesh(new T.BoxGeometry(.08, .055, .16), shoe, n * 2),
    bags: new T.InstancedMesh(new T.BoxGeometry(.13, .23, .18), mat('#755f4b', .86), n),
  };
  const clothes = ['#536e78', '#a19a7e', '#a06c4c', '#3b4c5b', '#768681', '#78646a', '#c2b39b', '#405f62', '#7c8e9a', '#936350'];
  for (let i = 0; i < n; i++) {
    const color = new T.Color(clothes[i % clothes.length]); meshes.body.setColorAt(i, color); meshes.arms.setColorAt(i * 2, color); meshes.arms.setColorAt(i * 2 + 1, color);
    meshes.head.setColorAt(i, new T.Color(['#bd9479', '#d0ac8c', '#a78369', '#d8b89a'][i % 4]));
  }
  for (const mesh of Object.values(meshes)) { world.add(mesh); mesh.castShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); }
  const root = new T.Object3D(), local = new T.Object3D(), matrix = new T.Matrix4(), step = new T.Object3D();
  function part(mesh, index, x, y, z, rotation = 0, scale = 1) {
    local.position.set(x, y, z); local.rotation.set(rotation, 0, 0); local.scale.setScalar(scale); local.updateMatrix();
    matrix.multiplyMatrices(root.matrix, local.matrix); mesh.setMatrixAt(index, matrix);
  }
  function update(t, train) {
    for (let i = 0; i < n; i++) {
      const p = people[i]; let x, y, z, angle = 0, walking = true, visible = true;
      if (p.type === 'commuter') {
        const position = commuterPosition(t + p.offset * 72);
        ({ x, y, z, angle } = position);
        if (y < 1.92 && y > -2.42 && (Math.abs(z - 1.6) < .1 || Math.abs(z - 3.1) < .1)) walking = false;
      } else if (p.type === 'crossing') {
        const phase = mod(t, 72), second = phase >= 36, clock = phase % 36;
        const forward = Boolean(second) !== Boolean(p.side);
        const travel = Math.min(1, Math.max(0, (clock - 20 - p.offset) / 6.8));
        const u = forward ? travel : 1 - travel;
        x = p.lane; y = 6.26; z = -2.8 + u * 7.7; angle = forward ? 0 : Math.PI;
        walking = travel > 0 && travel < 1;
      } else if (p.type === 'street') {
        const points = p.side ? [[-14.7, 6.27, -2.93], [14.8, 6.27, -2.93], [14.8, 6.27, -3.45], [-14.7, 6.27, -3.45]] : [[-5.2, 6.27, 8.75], [15.8, 6.27, 8.75], [15.8, 6.27, 9.6], [-5.2, 6.27, 9.6]];
        ({ x, y, z, angle } = pathPosition(points, t / 72 + p.offset));
      } else if (p.type === 'waiting') {
        x = p.x; y = -2.43; z = p.z; walking = false; angle = Math.sin(t * Math.PI / 18 + p.offset) * .12;
      } else if (p.type === 'boarding') {
        const clock = mod(t, 36);
        x = p.x + (p.exiting ? -.19 : .21); y = -2.4;
        if (p.exiting) {
          const travel = Math.min(1, Math.max(0, (clock - 9 - p.offset) / 2));
          z = 7.15 - travel * 2.5; angle = Math.PI;
          walking = clock > 9 + p.offset && clock < 11 + p.offset;
          visible = clock >= 9 && clock < 27;
          if (clock > 18) { z -= smooth((clock - 18) / 8) * 10; walking = true; }
        } else {
          const travel = Math.min(1, Math.max(0, (clock - 12 - p.offset) / 2));
          z = 5 + travel * 2.2; angle = 0; walking = clock >= 12 + p.offset && clock <= 14 + p.offset;
          visible = clock < 14 + p.offset || clock >= 27;
          if (clock >= 27) { z = -5.2 + smooth((clock - 27) / 8) * 10.2; walking = clock < 35; }
        }
      } else {
        x = p.x + Math.sin(t * Math.PI / 36 + p.offset * Math.PI * 2) * .35; y = 1.93; z = p.z; angle = Math.PI; walking = false;
      }
      const gait = walking ? Math.sin(t * Math.PI * 2 * 1.5 + i * 1.7) * .52 : .025 * Math.sin(t * Math.PI / 9 + i);
      root.position.set(x, y + (walking ? Math.abs(Math.sin(t * Math.PI * 3 + i)) * .014 : 0), z); root.rotation.y = angle; root.scale.setScalar(visible ? p.height : 0); root.updateMatrix();
      part(meshes.body, i, 0, .61, 0);
      part(meshes.head, i, 0, .92, -.005);
      part(meshes.hair, i, 0, .928, -.01);
      for (let side = 0; side < 2; side++) {
        const sign = side ? 1 : -1, a = gait * sign;
        part(meshes.arms, i * 2 + side, sign * .174, .6, Math.sin(a) * .11, -a);
        part(meshes.legs, i * 2 + side, sign * .075, .25, Math.sin(a) * .09, a);
        part(meshes.feet, i * 2 + side, sign * .075, .06 + Math.max(0, Math.sin(a)) * .05, .035 + Math.sin(a) * .2);
      }
      part(meshes.bags, i, .22, .39, -.015, .1, i % 3 === 0 ? 1 : 0);
    }
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    for (const { top, bottom, steps, reverse } of city.escalators) {
      for (let i = 0; i < 30; i++) {
        const u = mod(i / 30 + (reverse ? -1 : 1) * t / 12, 1);
        step.position.set(top[0] + (bottom[0] - top[0]) * u, top[1] + (bottom[1] - top[1]) * u - .08, top[2]); step.updateMatrix(); steps.setMatrixAt(i, step.matrix);
      }
      steps.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < city.turnstiles.length; i++) {
      const clock = mod(t + i * 2, 12);
      city.turnstiles[i].rotation.x = (Math.floor(clock / 4) + smooth(mod(clock, 4) / 1.4)) * Math.PI * 2 / 3;
    }
  }
  return { update, count: n };
}
