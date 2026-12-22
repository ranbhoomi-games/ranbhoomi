// world.js: RANBHOOMI, Patal Lok arena and 3-POV camera.
// Rath convention: faces local +Z (override with rathGroup.userData.forward), origin at chariot centre on the ground.
import * as THREE from 'three';

const SIZE = 4000, HALF = SIZE / 2, FOG = 0x3a1d16, SPAWN_CLEAR = 60;
const UP = new THREE.Vector3(0, 1, 0);
const SUN_OFFSET = new THREE.Vector3(-90, 130, 60);
let sun = null;

// ---------- noise ----------
let seed = 7;
const rand = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const wrap = (v, p) => ((v % p) + p) % p;
const mix = THREE.MathUtils.lerp;

function noise(x, y, p = 4096) { // tiles every p cells
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (i, j) => hash(wrap(i, p), wrap(j, p));
  return mix(mix(h(xi, yi), h(xi + 1, yi), u), mix(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

// ---------- ground textures ----------
function groundTextures(n = 1024) {
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  const color = make(), bump = make();
  const cg = color.getContext('2d'), bg = bump.getContext('2d');
  const ci = cg.createImageData(n, n), bi = bg.createImageData(n, n);
  const CELLS = 12;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n;
    const big = noise(u * 6, v * 6, 6), mid = noise(u * 24, v * 24, 24), fine = noise(u * 128, v * 128, 128);
    // Voronoi edges give cracked obsidian
    const px = u * CELLS + (mid - 0.5) * 0.7, py = v * CELLS + (fine - 0.5) * 0.25;
    let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = Math.floor(px) + i, gy = Math.floor(py) + j;
      const wx = wrap(gx, CELLS), wy = wrap(gy, CELLS);
      const d = Math.hypot(gx + hash(wx, wy) - px, gy + hash(wy + 31, wx + 17) - py);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const soil = THREE.MathUtils.smoothstep(big, 0.4, 0.65); // dried soil vs obsidian
    const crack = (1 - THREE.MathUtils.smoothstep(f2 - f1, 0.01, 0.08)) * (1 - soil * 0.7);
    const shade = (0.7 + mid * 0.4 + fine * 0.35) * (1 - crack * 0.7);
    const k = (y * n + x) * 4;
    ci.data[k] = mix(62, 122, soil) * shade;
    ci.data[k + 1] = mix(52, 84, soil) * shade;
    ci.data[k + 2] = mix(54, 58, soil) * shade;
    bi.data[k] = bi.data[k + 1] = bi.data[k + 2] = 90 + mid * 80 + fine * 70 - crack * 90;
    ci.data[k + 3] = bi.data[k + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0);
  return [color, bump].map((c, i) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(32, 32);
    t.anisotropy = 8;
    if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

function skyEnvironment() { // gives the metallic water something to reflect
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#1d4a66'); grad.addColorStop(0.45, '#d9905a'); grad.addColorStop(0.55, '#3a1d16'); grad.addColorStop(1, '#100808');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- geometry helpers ----------
function merge(parts) {
  const pos = [], nor = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

function limb(points, r0, r1) { // twisted, tapered trunk or branch
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const S = 8, R = 8, g = new THREE.TubeGeometry(curve, S, 1, R), p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= S; i++) {
    const t = i / S, c = curve.getPointAt(t);
    for (let j = 0; j <= R; j++) {
      const k = i * (R + 1) + j;
      const r = mix(r0, r1, t) * (1 + 0.22 * Math.sin((j / R) * Math.PI * 6 + t * 9));
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

function rough(radius, detail, amount) {
  const g = new THREE.IcosahedronGeometry(radius, detail), p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + (noise(v.x * 1.7 + v.z, v.y * 1.7 - v.z) - 0.5) * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function treeVariant(leafy) {
  const wood = [limb([[0, -0.5, 0], [0.6, 3, 0.2], [-0.4, 6, -0.3], [0.3, 9, 0]], 1.5, 0.55)];
  const leaves = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand(-0.3, 0.3), len = rand(4, 7), y = rand(5, 8.5);
    const tip = [Math.cos(a) * len, y + rand(2, 4), Math.sin(a) * len];
    wood.push(limb([[0, y, 0], [tip[0] * 0.5, y + rand(0.5, 2.5), tip[2] * 0.5], tip], 0.55, 0.08));
    if (leafy) {
      leaves.push(rough(rand(2.2, 3.4), 1, 0.7).scale(1, 0.55, 1).translate(...tip));
      wood.push(limb([[tip[0] * 0.7, y + 2, tip[2] * 0.7], [tip[0] * 0.75, -0.3, tip[2] * 0.75]], 0.12, 0.2)); // aerial root
    }
  }
  return { wood: merge(wood), leaves: leafy ? merge(leaves) : null };
}

function grassCluster() {
  const pos = [];
  for (let i = 0; i < 260; i++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand()) * 5, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = rand(2, 4.2), w = rand(0.1, 0.22), b = rand(0, Math.PI), dx = Math.cos(b) * w, dz = Math.sin(b) * w;
    pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + rand(-0.9, 0.9), h, z + rand(-0.9, 0.9));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function createRanbhoomiWorld(scene) {
  seed = 7; // same map every match
  const group = new THREE.Group(); group.name = 'ranbhoomi';
  scene.add(group);
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.FogExp2(FOG, 0.0016);
  const colliders = [], zones = [], taken = [];

  // ---------- light ----------
  group.add(new THREE.HemisphereLight(0xffc9a0, 0x2a1a22, 1.1));
  sun = new THREE.DirectionalLight(0xffc27a, 2.6);
  sun.position.copy(SUN_OFFSET);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
  group.add(sun, sun.target);

  // ---------- placement ----------
  function place(radius, spread = HALF - 80) {
    for (let t = 0; t < 60; t++) {
      const x = rand(-spread, spread), z = rand(-spread, spread);
      if (Math.hypot(x, z) < SPAWN_CLEAR + radius) continue;
      if (taken.some(o => Math.hypot(o.x - x, o.z - z) < o.r + radius + 7)) continue;
      const spot = { x, z, r: radius };
      taken.push(spot);
      return spot;
    }
    return null;
  }

  // ponds first, so the ground can be levelled under them
  const ponds = [];
  for (let i = 0; i < 18; i++) {
    const s = place(rand(13, 24), i < 5 ? 350 : HALF - 120);
    if (s) ponds.push(s);
  }
  const rawHeight = (x, z) => (noise(x / 180, z / 180) - 0.5) * 6 + (noise(x / 55 + 9, z / 55) - 0.5) * 1.2;
  ponds.forEach(p => { p.y = rawHeight(p.x, p.z); });
  function getHeightAt(x, z) {
    let h = rawHeight(x, z);
    for (const p of ponds) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r + 60) h = mix(p.y, h, THREE.MathUtils.smoothstep(d, p.r + 18, p.r + 60));
    }
    return h;
  }

  // ---------- terrain ----------
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 320, 320).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, tint = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, getHeightAt(x, z));
    const s = 0.7 + noise(x / 260, z / 260) * 0.6; // hides texture tiling
    tint.push(s, s * 0.97, s * 0.95);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geo.computeVertexNormals();
  const [map, bumpMap] = groundTextures();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3, vertexColors: true, roughness: 0.95 }));
  terrain.receiveShadow = true;
  group.add(terrain);

  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const dummy = new THREE.Object3D();
  const matrix = (x, y, z, sx, sy, sz, ry = 0, rx = 0) => {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, ry, 0);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };
  function instances(geometry, material, list) {
    const m = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  // ---------- trees ----------
  const bark = std(0x3b2a20), foliage = std(0x34401f, { flatShading: true });
  [treeVariant(true), treeVariant(true), treeVariant(false)].forEach(v => {
    const list = [];
    for (let i = 0; i < 80; i++) {
      const s = rand(0.8, 1.6), spot = place(6 * s, i < 14 ? 400 : undefined);
      if (!spot) continue;
      list.push(matrix(spot.x, getHeightAt(spot.x, spot.z), spot.z, s, s, s, rand(0, 6.28)));
      colliders.push({ type: 'tree', x: spot.x, z: spot.z, radius: 1.6 * s, height: 10 * s, blocksArrows: true });
    }
    instances(v.wood, bark, list);
    if (v.leaves) instances(v.leaves, foliage, list);
  });

  // ---------- boulders ----------
  [0x4a3f3c, 0x2e282b, 0x5a4638].forEach(color => {
    const list = [];
    for (let i = 0; i < 100; i++) {
      const r = rand(2, 6), spot = place(r * 1.2, i < 18 ? 400 : undefined);
      if (!spot) continue;
      const y = getHeightAt(spot.x, spot.z) + r * 0.25;
      list.push(matrix(spot.x, y, spot.z, r, r * rand(0.7, 1.3), r, rand(0, 6.28), rand(-0.3, 0.3)));
      colliders.push({ type: 'rock', x: spot.x, z: spot.z, radius: r * 1.05, height: r * 1.5, blocksArrows: true });
    }
    instances(rough(1, 1, 0.8), std(color, { flatShading: true }), list);
  });

  // ---------- war bushes ----------
  const grass = [], clumps = [];
  for (let i = 0; i < 320; i++) {
    const s = rand(0.9, 1.6), spot = place(5 * s, i < 50 ? 450 : undefined);
    if (!spot) continue;
    const y = getHeightAt(spot.x, spot.z);
    grass.push(matrix(spot.x, y - 0.2, spot.z, s, s, s, rand(0, 6.28)));
    for (let j = 0; j < 3; j++) {
      const k = rand(1, 1.8) * s;
      clumps.push(matrix(spot.x + rand(-4, 4) * s, y + k * 0.4, spot.z + rand(-4, 4) * s, k, k * 0.8, k, rand(0, 6.28)));
    }
    zones.push({ type: 'stealth', x: spot.x, z: spot.z, radius: 5 * s });
  }
  instances(grassCluster(), std(0x78702f, { side: THREE.DoubleSide }), grass);
  instances(rough(1, 1, 1.1), std(0x3f4a22, { flatShading: true }), clumps);

  // ---------- sacred kunds ----------
  const water = std(0x14606e, { metalness: 0.9, roughness: 0.1, envMap: skyEnvironment(), emissive: 0x03222a });
  const stones = [];
  for (const pond of ponds) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(pond.r, 48).rotateX(-Math.PI / 2), water);
    mesh.position.set(pond.x, pond.y + 0.15, pond.z);
    group.add(mesh);
    zones.push({ type: 'healing', x: pond.x, z: pond.z, radius: pond.r });
    const count = Math.round(pond.r * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2, s = rand(0.7, 1.4);
      stones.push(matrix(pond.x + Math.cos(a) * pond.r, pond.y + 0.2, pond.z + Math.sin(a) * pond.r, s, s * 0.6, s, rand(0, 6.28)));
    }
  }
  instances(rough(1, 1, 0.3), std(0x8a817a), stones);

  // ---------- lava fissures ----------
  const core = [], glow = [];
  const quad = (out, a, b, w, lift) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / len * w, nz = (b.x - a.x) / len * w;
    const v = (q, s) => [q.x + nx * s, getHeightAt(q.x + nx * s, q.z + nz * s) + lift, q.z + nz * s];
    out.push(...v(a, 1), ...v(b, 1), ...v(a, -1), ...v(b, 1), ...v(b, -1), ...v(a, -1));
  };
  for (let i = 0; i < 40; i++) {
    const spot = place(8, i < 6 ? 300 : undefined);
    if (!spot) continue;
    let a = { x: spot.x, z: spot.z }, dir = rand(0, 6.28);
    for (let j = 0; j < 10; j++) {
      dir += rand(-0.8, 0.8);
      const b = { x: a.x + Math.cos(dir) * 8, z: a.z + Math.sin(dir) * 8 };
      if (ponds.some(q => Math.hypot(q.x - b.x, q.z - b.z) < q.r + 6) || Math.hypot(b.x, b.z) < SPAWN_CLEAR) break;
      const w = Math.sin(((j + 0.5) / 10) * Math.PI) * 1.4;
      quad(core, a, b, w, 0.3);
      quad(glow, a, b, w * 3.5, 0.2);
      zones.push({ type: 'lava', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, radius: 4 });
      a = b;
    }
  }
  const lavaMesh = (verts, params) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthWrite: false, ...params }));
    group.add(m);
    return m;
  };
  lavaMesh(glow, { color: 0xff3300, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending });
  const lava = lavaMesh(core, { color: 0xff6a14, toneMapped: false });
  lava.onBeforeRender = () => lava.material.color.setHSL(0.06, 1, 0.5 + Math.sin(performance.now() * 0.002) * 0.08);

  // ---------- border walls ----------
  const blocks = [], towers = [];
  for (let t = -HALF; t <= HALF; t += 40) {
    for (const side of [-HALF, HALF]) {
      for (const [x, z, ry] of [[t, side, 0], [side, t, Math.PI / 2]]) {
        const h = rand(28, 38);
        blocks.push(matrix(x, h / 2 - 5, z, 41, h, 16, ry));
        if ((t + HALF) % 400 === 0) towers.push(matrix(x, 23, z, 26, 56, 26));
      }
    }
  }
  const stone = std(0x51413a, { map: null, flatShading: true });
  instances(new THREE.BoxGeometry(1, 1, 1), stone, blocks);
  instances(new THREE.CylinderGeometry(0.45, 0.6, 1, 8), stone, towers);

  // ---------- game helpers ----------
  const limit = HALF - 15;
  const bounds = { minX: -limit, maxX: limit, minZ: -limit, maxZ: limit };
  // call after moving the Rath; pushes it out of rocks, trees and walls (returns true on a hit)
  function resolveCollision(position, radius = 3) {
    let hit = false;
    for (const c of colliders) {
      const dx = position.x - c.x, dz = position.z - c.z, min = c.radius + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001;
      position.x = c.x + (dx / d) * min;
      position.z = c.z + (dz / d) * min;
      hit = true;
    }
    const x = THREE.MathUtils.clamp(position.x, -limit + radius, limit - radius);
    const z = THREE.MathUtils.clamp(position.z, -limit + radius, limit - radius);
    hit ||= x !== position.x || z !== position.z;
    position.x = x; position.z = z;
    return hit;
  }

  return { colliders, zones, bounds, getHeightAt, resolveCollision, group };
}

// ---------- camera ----------
// back/ahead are along the Rath heading; side is + to the warrior's right
export const CAMERA_RIG = [
  { back: 2.4, height: 5, side: 0, ahead: 60, lookY: 2.5, fov: 70, turn: 14 }, // Warrior Eye
  { back: 18, height: 11, side: 0, ahead: 8, lookY: 2, fov: 60, turn: 6 },     // Ranbhoomi 3/4
  { back: 2, height: 38, side: 0, ahead: 0, lookY: 0, fov: 60, turn: 4 },      // Akash-Drishti
];
const q = new THREE.Quaternion(), anchor = new THREE.Vector3(), fwd = new THREE.Vector3();
const right = new THREE.Vector3(), target = new THREE.Vector3();

export function updateCameraPOV(camera, rathGroup, povMode, deltaTime) {
  const goal = CAMERA_RIG[povMode] || CAMERA_RIG[1];
  const dt = Math.min(deltaTime, 0.1);
  rathGroup.updateWorldMatrix(true, false);
  rathGroup.getWorldPosition(anchor);
  rathGroup.getWorldQuaternion(q);
  fwd.copy(rathGroup.userData.forward || { x: 0, y: 0, z: 1 }).applyQuaternion(q);
  const heading = Math.atan2(fwd.x, fwd.z);
  const s = camera.userData.rig ||= { ...goal, heading, y: anchor.y };

  // damp the rig, never the Rath's x/z: lagging those is what pushes it off-centre
  const k = 1 - Math.exp(-6 * dt);
  for (const key of ['back', 'height', 'side', 'ahead', 'lookY', 'fov']) s[key] = mix(s[key], goal[key], k);
  const turn = Math.atan2(Math.sin(heading - s.heading), Math.cos(heading - s.heading));
  s.heading += turn * (1 - Math.exp(-goal.turn * dt));
  s.y = mix(s.y, anchor.y, 1 - Math.exp(-10 * dt));
  anchor.y = s.y;

  fwd.set(Math.sin(s.heading), 0, Math.cos(s.heading));
  right.crossVectors(fwd, UP);
  camera.position.copy(anchor).addScaledVector(fwd, -s.back).addScaledVector(right, s.side);
  camera.position.y += s.height;
  target.copy(anchor).addScaledVector(fwd, s.ahead).addScaledVector(right, s.side);
  target.y += s.lookY;
  camera.up.copy(UP);
  camera.lookAt(target);

  if (Math.abs(camera.fov - s.fov) > 0.01 || camera.far !== 3000) {
    camera.fov = s.fov; camera.far = 3000;
    camera.updateProjectionMatrix();
  }
  if (sun) { // shadow frustum travels with the player
    sun.target.position.copy(anchor);
    sun.position.copy(anchor).add(SUN_OFFSET);
  }
}
