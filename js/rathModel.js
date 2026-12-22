// rathModel.js : RANBHOOMI chariot, horse and warrior. Faces +Z, ground at y = 0.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const PI = Math.PI;

function makeMaterials(theme) {
  const t = typeof theme === 'object' && theme ? theme : { primary: theme };
  const std = (color, roughness, metalness, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const primary = t.primary ?? 0x8b1020;
  const secondary = t.secondary ?? 0x1d2f6f;
  return {
    paint: std(primary, 0.5, 0.25, { side: THREE.DoubleSide }),
    cloth: std(secondary, 0.7, 0.05, { side: THREE.DoubleSide }),
    silk: std(primary, 0.45, 0.1, { side: THREE.DoubleSide, transparent: true, opacity: 0.4, depthWrite: false }),
    gold: std(t.accent ?? 0xd4a537, 0.32, 0.85),
    bronze: std(0x9c6b30, 0.4, 0.8),
    iron: std(0x4a4a50, 0.45, 0.75),
    wood: std(0x4a2a17, 0.68, 0.05),
    leather: std(0x3a2214, 0.7, 0.05),
    coat: std(0x6b3b20, 0.62, 0.05),
    hair: std(0x17100c, 0.7, 0.05),
    skin: std(0xa86b45, 0.6, 0.05)
  };
}

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
const sphere = (r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const o = mesh(new THREE.SphereGeometry(r, 24, 16), mat, p, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
};
const box = (w, h, d, mat, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, p, x, y, z);
const torus = (r, tube, mat, p, x, y, z, arc = PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 10, 48, arc), mat, p, x, y, z);

// Stretch a unit-height cylinder between two points
function place(o, a, b) {
  const d = b.clone().sub(a);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.scale.y = d.length();
  o.quaternion.setFromUnitVectors(UP, d.normalize());
}
function limb(a, b, r0, r1, mat, parent) {
  const o = mesh(new THREE.CylinderGeometry(r1, r0, 1, 16), mat, parent);
  place(o, a, b);
  return o;
}
function tube(points, radius, mat, parent) {
  const curve = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(curve, 32, radius, 10), mat, parent);
}
function taper(points, r0, r1, mat, parent) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 24, radial = 14;
  const geo = new THREE.TubeGeometry(curve, segs, 1, radial);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const c = curve.getPointAt(i / segs);
    const r = THREE.MathUtils.lerp(r0, r1, i / segs);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return mesh(geo, mat, parent);
}
const lathe = (profile, mat, parent, x, y, z) =>
  mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 32), mat, parent, x, y, z);

function buildWheel(M, R, parent, x, y, z) {
  const steer = group(parent, x, y, z);
  const spin = group(steer);
  torus(R - 0.07, 0.065, M.wood, spin).rotation.y = PI / 2;
  torus(R - 0.01, 0.035, M.iron, spin).rotation.y = PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const dir = V(0, Math.cos(a), Math.sin(a));
    limb(dir.clone().multiplyScalar(0.12), dir.clone().multiplyScalar(R - 0.1), 0.05, 0.032, M.wood, spin);
    sphere(0.035, M.gold, spin, Math.sign(x) * 0.07, dir.y * (R - 0.07), dir.z * (R - 0.07));
  }
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 24), M.bronze, spin).rotation.z = PI / 2;
  sphere(0.1, M.gold, spin, Math.sign(x) * 0.15, 0, 0);
  return { steer, spin, R };
}

function buildChariot(M, type, root) {
  const heavy = type === 1;
  const R = heavy ? 0.8 : 0.95;
  const floor = R + 0.2;
  const back = heavy ? -1.4 : -0.9;
  const w = 0.8, front = 0.45;
  const body = group(root);
  const wheels = [];

  (heavy ? [-0.85, 0.85] : [0]).forEach((z) => {
    limb(V(-1.12, R, z), V(1.12, R, z), 0.07, 0.07, M.iron, body);
    [-1.08, 1.08].forEach((x) => {
      const wh = buildWheel(M, R, body, x, R, z);
      wh.isFront = heavy && z > 0;
      wheels.push(wh);
    });
  });

  // Floor: flat rear, rounded front (shape y maps to world -z)
  const s = new THREE.Shape();
  s.moveTo(-w, -back);
  s.lineTo(w, -back);
  s.lineTo(w, -front);
  s.absarc(0, -front, w, 0, -PI, true);
  s.closePath();
  const deck = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03, curveSegments: 32 }), M.wood, body, 0, floor - 0.17, 0);
  deck.rotation.x = -PI / 2;

  // Carved side panels, rails and balusters
  [-w, w].forEach((x) => {
    const p = new THREE.Shape();
    p.moveTo(back, 0);
    p.lineTo(front, 0);
    p.lineTo(front, 0.72);
    p.bezierCurveTo(0, 0.45, back * 0.4, 0.85, back, 0.55);
    p.closePath();
    const panel = mesh(new THREE.ExtrudeGeometry(p, { depth: 0.06, bevelEnabled: false }), M.paint, body, x + 0.03, floor, 0);
    panel.rotation.y = -PI / 2;
    tube([V(x, floor + 0.55, back), V(x, floor + 0.72, back * 0.45), V(x, floor + 0.62, 0), V(x, floor + 0.72, front)], 0.05, M.gold, body);
    tube([V(x, floor + 0.04, back), V(x, floor + 0.04, front)], 0.04, M.gold, body);
    for (let i = 0; i < 5; i++) {
      const z = THREE.MathUtils.lerp(back + 0.15, front - 0.12, i / 4);
      const side = x + Math.sign(x) * 0.04;
      limb(V(side, floor, z), V(side, floor + 0.55, z), 0.028, 0.02, M.bronze, body);
      torus(0.085, 0.015, M.gold, body, side, floor + 0.3, z).rotation.y = PI / 2;
    }
  });

  // Dhala: curved front shield with gold trim and boss
  mesh(new THREE.CylinderGeometry(w, w, 0.82, 40, 1, true, -PI / 2, PI), M.paint, body, 0, floor + 0.41, front);
  [0.03, 0.82].forEach((h) => (torus(w, 0.045, M.gold, body, 0, floor + h, front, PI).rotation.x = PI / 2));
  const boss = group(body, 0, floor + 0.44, front + w + 0.02);
  sphere(0.22, M.bronze, boss, 0, 0, 0, 1, 1, 0.35);
  torus(0.26, 0.03, M.gold, boss);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    limb(V(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0), V(Math.cos(a) * 0.37, Math.sin(a) * 0.37, -0.03), 0.028, 0.002, M.gold, boss);
  }

  // Rear step
  box(1, 0.08, 0.36, M.wood, body, 0, floor - 0.42, back - 0.22);
  [-0.45, 0.45].forEach((x) => limb(V(x, floor - 0.42, back - 0.2), V(x, floor - 0.1, back), 0.03, 0.03, M.iron, body));

  // Jua: draught shafts and yoke
  [-0.52, 0.52].forEach((x) => {
    tube([V(x * 0.8, floor - 0.1, 0.9), V(x, floor, 2.2), V(x, 1.72, 3.2), V(x, 1.98, 4)], 0.055, M.wood, body);
  });
  limb(V(-0.65, 2.02, 3.95), V(0.65, 2.02, 3.95), 0.055, 0.055, M.wood, body);
  [-0.65, 0.65].forEach((x) => sphere(0.08, M.gold, body, x, 2.02, 3.95));

  return { body, wheels, floor, back, w, front };
}

function buildVariant(M, type, c) {
  const { body, floor, back, w, front } = c;
  const fx = {};
  if (type === 2) { // Garuda wings
    fx.wings = [-1, 1].map((side) => {
      const wing = group(body, side * (w + 0.12), floor + 0.85, -0.1);
      for (let i = 0; i < 7; i++) {
        const len = 1.5 - i * 0.14;
        const f = new THREE.Shape();
        f.moveTo(0, 0);
        f.quadraticCurveTo(len * 0.5, 0.2, len, 0.02);
        f.quadraticCurveTo(len * 0.5, -0.08, 0, -0.1);
        const blade = mesh(new THREE.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.008 }), i % 2 ? M.bronze : M.gold, wing, side * i * 0.012, -i * 0.04, 0);
        // blade points outward and back, rising higher for the upper feathers
        const dir = V(side * 0.6, 0.55 - i * 0.12, -0.6).normalize();
        blade.quaternion.setFromUnitVectors(V(1, 0, 0), dir);
      }
      sphere(0.14, M.gold, wing, 0, 0, 0);
      return { wing, side };
    });
  }
  if (type === 3) { // Nandi ram front
    const head = group(body, 0, floor - 0.02, front + w + 0.12);
    sphere(0.27, M.bronze, head, 0, 0, 0, 1, 1.05, 0.9);
    sphere(0.17, M.bronze, head, 0, -0.15, 0.2, 1.1, 0.8, 1.1);
    [-1, 1].forEach((s) => {
      taper([V(s * 0.18, 0.15, 0), V(s * 0.6, 0.18, 0.1), V(s * 0.82, 0.4, 0.45), V(s * 0.72, 0.65, 0.8)], 0.11, 0.008, M.gold, head);
      sphere(0.04, M.iron, head, s * 0.12, 0.06, 0.24);
      sphere(0.1, M.bronze, head, s * 0.28, 0.02, -0.02, 1.5, 0.45, 0.7);
    });
    torus(0.08, 0.018, M.iron, head, 0, -0.24, 0.34);
  }
  if (type === 4) { // Surya Mandal halo
    fx.halo = group(body, 0, floor + 1.55, back - 0.12);
    torus(0.72, 0.05, M.gold, fx.halo);
    torus(0.54, 0.025, M.bronze, fx.halo);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2, d = V(Math.cos(a), Math.sin(a), 0);
      limb(d.clone().multiplyScalar(0.75), d.clone().multiplyScalar(i % 2 ? 0.95 : 1.1), 0.05, 0.002, M.gold, fx.halo);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      limb(V(0, 0, 0), V(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0), 0.02, 0.015, M.bronze, fx.halo);
    }
    sphere(0.17, M.gold, fx.halo, 0, 0, 0, 1, 1, 0.45);
    [-0.4, 0.4].forEach((x) => limb(V(x, floor, back), V(x * 0.6, floor + 1.1, back - 0.12), 0.035, 0.03, M.bronze, body));
  }
  return fx;
}

function buildCanopy(M, c) {
  const { body, floor, back } = c;
  const top = floor + 2.55;
  [[-0.72, back + 0.08], [0.72, back + 0.08], [-0.72, 0.45], [0.72, 0.45]].forEach(([x, z]) => {
    limb(V(x, floor, z), V(x, top, z), 0.035, 0.025, M.gold, body);
  });
  const cz = (back + 0.45) / 2;
  mesh(new THREE.ConeGeometry(1.2, 0.55, 32, 3, true), M.silk, body, 0, top + 0.27, cz);
  torus(1.2, 0.03, M.gold, body, 0, top, cz).rotation.x = PI / 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    mesh(new THREE.ConeGeometry(0.035, 0.14, 8), M.gold, body, Math.cos(a) * 1.2, top - 0.09, cz + Math.sin(a) * 1.2).rotation.x = PI;
  }
  limb(V(0, top + 0.5, cz), V(0, top + 1.45, cz), 0.028, 0.018, M.wood, body);
  sphere(0.06, M.gold, body, 0, top + 1.48, cz);

  // Dhwaja: triangle trailing toward -Z
  const geo = new THREE.PlaneGeometry(1, 0.55, 20, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5;
    p.setXYZ(i, 0, p.getY(i) * (1 - u * 0.96), -u * 1.15);
  }
  geo.computeVertexNormals();
  const flag = mesh(geo, M.cloth, body, 0, top + 1.12, cz);
  return { flag, base: p.array.slice() };
}

function buildWarrior(M, c) {
  const g = group(c.body, 0, c.floor, -0.2);
  [-1, 1].forEach((s) => {
    limb(V(s * 0.19, 0.08, 0), V(s * 0.14, 0.5, 0), 0.07, 0.1, M.cloth, g);
    sphere(0.08, M.leather, g, s * 0.19, 0.06, 0.06, 1, 0.7, 1.8);
    torus(0.08, 0.02, M.gold, g, s * 0.18, 0.17, 0).rotation.x = PI / 2;
  });
  lathe([[0.3, 0.4], [0.27, 0.65], [0.23, 0.85], [0.19, 1]], M.cloth, g).scale.z = 0.75;
  box(0.14, 0.52, 0.04, M.paint, g, 0, 0.7, 0.21);
  // Kavach
  lathe([[0.19, 0.96], [0.21, 1.1], [0.29, 1.35], [0.27, 1.47], [0.09, 1.55]], M.bronze, g).scale.z = 0.7;
  [-0.11, 0.11].forEach((x) => sphere(0.12, M.gold, g, x, 1.33, 0.14, 1, 0.85, 0.4));
  const belt = torus(0.21, 0.035, M.gold, g, 0, 1, 0);
  belt.rotation.x = PI / 2;
  belt.scale.y = 0.75;
  // Head and Shirastran
  limb(V(0, 1.5, 0), V(0, 1.62, 0), 0.075, 0.07, M.skin, g);
  sphere(0.14, M.skin, g, 0, 1.73, 0, 0.95, 1.1, 1);
  [-0.05, 0.05].forEach((x) => sphere(0.016, M.hair, g, x, 1.74, 0.132));
  tube([V(-0.08, 1.66, 0.11), V(0, 1.69, 0.145), V(0.08, 1.66, 0.11)], 0.014, M.hair, g);
  lathe([[0.158, 0], [0.155, 0.07], [0.11, 0.17], [0.045, 0.26], [0.008, 0.38]], M.gold, g, 0, 1.78, -0.005);
  torus(0.158, 0.018, M.bronze, g, 0, 1.79, -0.005).rotation.x = PI / 2;
  sphere(0.03, M.paint, g, 0, 2.17, -0.005);

  const arm = (parent, sh, el, hand) => {
    limb(sh, el, 0.085, 0.065, M.skin, parent);
    limb(el, hand, 0.065, 0.045, M.skin, parent);
    limb(el.clone().lerp(hand, 0.3), el.clone().lerp(hand, 0.85), 0.072, 0.056, M.bronze, parent);
    sphere(0.065, M.skin, parent, el.x, el.y, el.z);
    sphere(0.06, M.skin, parent, hand.x, hand.y, hand.z);
    sphere(0.13, M.gold, parent, sh.x, sh.y + 0.02, sh.z, 1, 0.75, 1);
  };
  const leftHand = V(0.24, 1.15, 0.45);
  arm(g, V(0.31, 1.42, 0), V(0.43, 1.13, 0.1), leftHand);
  const handMark = group(g, leftHand.x, leftHand.y, leftHand.z);

  // Bow arm, pivoting at the right shoulder for aiming
  const aimArm = group(g, -0.31, 1.42, 0);
  const hand = V(-0.19, 0.02, 0.52);
  arm(aimArm, V(0, 0, 0), V(-0.2, -0.13, 0.2), hand);
  const at = (y, z) => V(hand.x, hand.y + y, hand.z + z);
  tube([at(-0.72, -0.14), at(-0.45, 0.08), at(0, 0), at(0.45, 0.08), at(0.72, -0.14)], 0.028, M.wood, aimArm);
  limb(at(-0.72, -0.14), at(0.72, -0.14), 0.005, 0.005, M.leather, aimArm);
  limb(at(0.04, -0.14), at(0.04, 0.5), 0.012, 0.012, M.wood, aimArm);
  limb(at(0.04, 0.5), at(0.04, 0.63), 0.035, 0.001, M.iron, aimArm);

  limb(V(0.1, 0.95, -0.24), V(-0.16, 1.55, -0.26), 0.08, 0.1, M.leather, g);
  for (let i = 0; i < 4; i++) limb(V(-0.19 + i * 0.03, 1.55, -0.26), V(-0.25 + i * 0.04, 1.75, -0.27), 0.01, 0.025, M.paint, g);
  return { handMark, aimArm };
}

function buildHorse(M, root) {
  const horse = group(root, 0, 0, 3.5);
  const torso = group(horse, 0, 1.55, 0);
  lathe([[0.01, -0.85], [0.3, -0.75], [0.43, -0.45], [0.36, 0], [0.42, 0.45], [0.32, 0.72], [0.01, 0.85]], M.coat, torso).rotation.x = PI / 2;
  sphere(0.4, M.coat, torso, 0, 0.02, 0.48, 0.95, 1.1, 0.95); // chest
  [-0.18, 0.18].forEach((x) => sphere(0.31, M.coat, torso, x, 0.05, -0.5, 0.9, 1.15, 1.1)); // haunches
  // Saddle cloth and collar
  mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.55, 32, 1, true, PI / 2, PI), M.cloth, torso).rotation.x = PI / 2;
  [-0.28, 0.28].forEach((z) => (torus(0.435, 0.022, M.gold, torso, 0, 0, z, PI).rotation.z = 0));
  torus(0.39, 0.05, M.leather, torso, 0, 0.08, 0.66).rotation.x = -0.45;

  const neck = group(torso, 0, 0.15, 0.6);
  const np = [V(0, 0, 0), V(0, 0.45, 0.22), V(0, 0.75, 0.45)];
  taper(np, 0.3, 0.15, M.coat, neck);
  const mane = [];
  const curve = new THREE.CatmullRomCurve3(np);
  for (let i = 0; i < 11; i++) {
    const t = i / 10, pt = curve.getPoint(t);
    const lock = group(neck, 0, pt.y + 0.1, pt.z - THREE.MathUtils.lerp(0.23, 0.1, t));
    taper([V(0, 0, 0), V(0.05, -0.08, -0.13), V(0.08, -0.25, -0.18)], 0.065, 0.004, M.hair, lock);
    mane.push(lock);
  }

  const head = group(neck, 0, 0.78, 0.47);
  sphere(0.18, M.coat, head, 0, 0.02, 0.05, 0.85, 1, 1.1);
  taper([V(0, 0.02, 0.1), V(0, -0.14, 0.3), V(0, -0.3, 0.45)], 0.15, 0.085, M.coat, head);
  sphere(0.095, M.hair, head, 0, -0.31, 0.46, 1, 0.85, 1);
  const bits = [-1, 1].map((s) => {
    mesh(new THREE.ConeGeometry(0.055, 0.22, 10), M.coat, head, s * 0.1, 0.23, -0.01).rotation.z = -s * 0.25;
    sphere(0.032, M.hair, head, s * 0.14, 0.05, 0.14);
    sphere(0.018, M.hair, head, s * 0.06, -0.3, 0.54);
    tube([V(s * 0.1, 0.15, 0), V(s * 0.16, 0, 0.13), V(s * 0.11, -0.22, 0.38)], 0.016, M.leather, head);
    torus(0.04, 0.01, M.gold, head, s * 0.11, -0.23, 0.38).rotation.y = PI / 2;
    return group(head, s * 0.11, -0.23, 0.38);
  });
  torus(0.11, 0.016, M.leather, head, 0, -0.22, 0.37).rotation.x = -0.85;
  sphere(0.04, M.gold, head, 0, 0.14, 0.2);

  // Legs: hip -> thigh -> knee -> cannon -> hoof. phase order gives a gallop
  const legs = [[-1, -0.55, 0], [1, -0.55, 0.12], [-1, 0.52, 0.48], [1, 0.52, 0.6]].map(([s, z, phase]) => {
    const hind = z < 0;
    const hip = group(torso, s * 0.27, -0.12, z);
    sphere(0.17, M.coat, hip, 0, -0.03, 0, 0.8, 1.35, 1);
    const kneeZ = hind ? -0.1 : 0;
    limb(V(0, 0, 0), V(0, -0.68, kneeZ), 0.15, 0.075, M.coat, hip);
    const knee = group(hip, 0, -0.68, kneeZ);
    sphere(0.085, M.coat, knee, 0, 0, 0);
    limb(V(0, 0, 0), V(0, -0.6, -kneeZ * 0.5), 0.068, 0.048, M.coat, knee);
    sphere(0.065, M.hair, knee, 0, -0.56, -kneeZ * 0.47);
    mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.13, 16), M.hair, knee, 0, -0.64, -kneeZ * 0.5 + 0.02);
    return { hip, knee, phase, hind };
  });

  const tail = [];
  let joint = group(torso, 0, 0.2, -0.8);
  for (let i = 0; i < 6; i++) {
    taper([V(0, 0, 0), V(0, -0.1, -0.09), V(0, -0.2, -0.13)], 0.08 + Math.sin(i * 0.55) * 0.05, 0.075 + Math.sin((i + 1) * 0.55) * 0.04 - (i === 5 ? 0.07 : 0), M.hair, joint);
    tail.push(joint);
    joint = group(joint, 0, -0.2, -0.13);
  }
  return { torso, neck, head, mane, legs, tail, bits };
}

export function createRathMesh(rathType = 0, colorTheme = {}) {
  const type = THREE.MathUtils.clamp(Math.floor(rathType) || 0, 0, 4);
  const M = makeMaterials(colorTheme);
  const root = new THREE.Group();
  root.name = 'rath';

  const chariot = buildChariot(M, type, root);
  const fx = buildVariant(M, type, chariot);
  const flag = buildCanopy(M, chariot);
  const warrior = buildWarrior(M, chariot);
  const horse = buildHorse(M, root);

  // Lagam: two sagging segments per side, re-stretched every frame
  const reins = horse.bits.map((bit) => ({
    bit,
    parts: [0, 1].map(() => mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), M.leather, root))
  }));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  function updateReins() {
    root.worldToLocal(warrior.handMark.getWorldPosition(b));
    reins.forEach(({ bit, parts }) => {
      root.worldToLocal(bit.getWorldPosition(a));
      mid.lerpVectors(a, b, 0.5).y -= 0.12;
      mid.x += Math.sign(a.x - b.x + 0.001) * 0.12;
      place(parts[0], a, mid);
      place(parts[1], mid, b);
    });
  }

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });

  let time = 0, phase = 0, steer = 0;
  root.updateAnimation = (deltaTime, speed = 0, turnAngle = 0) => {
    const dt = Math.min(deltaTime, 0.05);
    const k = Math.min(Math.abs(speed) / 12, 1);
    const move = Math.min(Math.abs(speed) / 2, 1); // eases legs to rest
    time += dt;
    if (speed) phase += Math.sign(speed) * dt * PI * 2 * (0.9 + 1.4 * k);
    steer = THREE.MathUtils.damp(steer, THREE.MathUtils.clamp(turnAngle, -0.6, 0.6), 8, dt);

    chariot.wheels.forEach((wh) => {
      wh.spin.rotation.x += (speed * dt) / wh.R;
      wh.steer.rotation.y = wh.isFront ? steer * 0.6 : 0;
    });
    horse.legs.forEach(({ hip, knee, phase: offset, hind }) => {
      const p = phase - offset * PI * 2;
      const amp = move * (0.3 + 0.4 * k);
      hip.rotation.x = Math.sin(p) * amp;
      const flex = Math.max(0, -Math.cos(p)) * amp * 1.8;
      knee.rotation.x = hind ? -flex * 0.7 : flex;
    });
    horse.torso.position.y = 1.55 + Math.abs(Math.sin(phase)) * 0.09 * k + Math.sin(time * 1.6) * 0.006;
    horse.torso.rotation.x = Math.sin(phase + 0.6) * 0.06 * k;
    horse.neck.rotation.set(Math.sin(phase + 1.5) * 0.1 * move + 0.18 * k, steer * 0.5, 0);
    horse.head.rotation.x = -Math.sin(phase + 1.5) * 0.07 * move - 0.08 * k;
    horse.mane.forEach((m, i) => {
      m.rotation.x = 0.7 * k + Math.sin(time * 9 - i * 0.6) * (0.05 + 0.18 * k);
    });
    horse.tail.forEach((t, i) => {
      t.rotation.x = (i === 0 ? 0.7 * k : 0.05 * k) + Math.sin(phase - i * 0.5) * 0.08 * move;
      t.rotation.z = Math.sin(time * (2 + 5 * k) - i * 0.7) * 0.09;
    });

    const p = flag.flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = flag.base[i * 3 + 2], u = -z / 1.15;
      p.setX(i, Math.sin(u * 8 - time * (7 + 8 * k)) * 0.16 * u - steer * u * u * 0.4);
    }
    p.needsUpdate = true;
    flag.flag.geometry.computeVertexNormals();
    flag.flag.geometry.computeBoundingSphere();

    fx.wings?.forEach(({ wing, side }) => (wing.rotation.z = side * Math.sin(time * (2 + 4 * k)) * (0.04 + 0.08 * k)));
    if (fx.halo) fx.halo.rotation.z += dt * (0.25 + k);

    updateReins();
  };

  root.userData = {
    rathType: type,
    aimArm: warrior.aimArm, // rotate .y / .x to aim the bow
    dispose() {
      root.traverse((o) => o.geometry?.dispose());
      Object.values(M).forEach((m) => m.dispose());
    }
  };
  root.updateAnimation(0, 0, 0);
  return root;
}
