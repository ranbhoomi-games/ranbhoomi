import { THREE, CFG } from './config.js';
const WATER = -8;
const K = CFG.SIZE / 4500;
const colliders = [];
import { mergeGeometries } from 'https://esm.sh/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js';
const { SIZE, SEG, TEX, HEIGHT, BASE } = CFG;

// Gradient noise; "p" wraps the x lattice so the wall texture has no seam.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return (s - Math.floor(s)) * Math.PI * 2; };
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
function noise(x, y, p = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const g = (i, j) => { const a = hash(p ? (ix + i) % p : ix + i, p ? (iy + j) % p : iy + j); return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); };
  const u = fade(fx);
  return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), fade(fy)) * 1.41;
}
function fbm(x, y, oct, p = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * noise(x * f, y * f, p * f); a *= 0.5; f *= 2; }
  return v;
}
const ridge = (x, y, p = 0) => Math.pow(1 - Math.min(1, Math.abs(fbm(x, y, 4, p)) * 2), 3);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function heightTexture(fn) {
  const cv = new OffscreenCanvas(TEX, TEX), ctx = cv.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(TEX, TEX);
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
    const i = (y * TEX + x) * 4, v = Math.round(255 * Math.min(1, Math.max(0, fn(x / TEX, y / TEX))));
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  return { tex, data: img.data };
}

// Wraps and mipmaps a data map so it stays stable at a distance.
const repeating = (t, x, y) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 4;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
};
// Tangent-space normals for pebbles and cracks, from a tileable bump field.
function detailNormal() {
  const b = new Float32Array(TEX * TEX);
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
    const u = x / TEX, v = y / TEX;
    b[y * TEX + x] = fbm(u * 16, v * 16, 4, 16) - ridge(u * 8, v * 8, 8) * 0.5;
  }
  const at = (x, y) => b[((y + TEX) % TEX) * TEX + (x + TEX) % TEX];
  const cv = new OffscreenCanvas(TEX, TEX), ctx = cv.getContext('2d'), img = ctx.createImageData(TEX, TEX), n = new THREE.Vector3();
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
    n.set((at(x - 1, y) - at(x + 1, y)) * 7, (at(x, y + 1) - at(x, y - 1)) * 7, 1).normalize();
    img.data.set([(n.x + 1) * 127.5, (n.y + 1) * 127.5, (n.z + 1) * 127.5, 255], (y * TEX + x) * 4);
  }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}
const bumps = detailNormal();
const normals = (x, y) => repeating(bumps.clone(), x, y);
const NS = new THREE.Vector2(0.8, 0.8);
// Mineral veins are glossy; the dust between them is matte.
const rockRough = heightTexture((u, v) => {
  const vein = smooth(0.6, 0.9, ridge(u * 6, v * 6, 6));
  return lerp(0.9 + noise(u * 64, v * 64, 64) * 0.08, 0.24 + Math.abs(noise(u * 24, v * 24, 24)) * 0.12, vein);
}).tex;

// AO from the heightmap: a texel lower than its surroundings is occluded.
const aoFrom = (data, wrap, gain, extra) => heightTexture((u, v) => {
  const x = u * TEX, y = v * TEX;
  const at = (i, j) => data[(Math.min(TEX - 1, Math.max(0, j)) * TEX + (wrap ? (i + TEX) % TEX : Math.min(TEX - 1, Math.max(0, i)))) * 4] / 255;
  const h = at(x, y);
  let occ = 0;
  for (const [r, w] of [[2, 6], [6, 3.5], [16, 2], [34, 1.2]]) {
    let sum = 0;
    for (let k = 0; k < 8; k++) sum += at(x + Math.round(Math.cos(k * Math.PI / 4) * r), y + Math.round(Math.sin(k * Math.PI / 4) * r));
    occ += Math.max(0, sum / 8 - h) * w;
  }
  return (1 - Math.min(0.75, occ * gain)) * extra(u, v);
}).tex;

const natural = (u0, v0) => {
  const u = u0 * K, v = v0 * K;
  const hills = fbm(u * 6 + 3, v * 6 + 7, 5);
  const mountains = smooth(0.05, 0.35, fbm(u * 3 + 11, v * 3 + 2, 3));
  const trench = 1 - smooth(0.02, 0.11, Math.abs(fbm(u * 4 + 20, v * 4 + 5, 2)));
  const h = BASE + hills * 0.35 + ridge(u * 11, v * 11) * mountains * 0.35
    - trench * 0.16 + noise(u * 70, v * 70) * 0.012;
  const d = Math.hypot(u0 - 0.5, v0 - 0.5) * SIZE;
  return lerp(BASE, h, smooth(180, 480, d)); // flat spawn plain
};

// Kunds take the nine lowest, well-spaced places on the natural terrain.
const KUNDS = [];
Array.from({ length: 700 }, (_, i) => {
  const a = hash(i, 3), r = 600 + (hash(i, 9) / 6.2832) * 5400, x = Math.cos(a) * r, z = Math.sin(a) * r;
  let h = 0;
  for (const dx of [-90, 0, 90]) for (const dz of [-90, 0, 90]) h += natural((x + dx) / SIZE + 0.5, (z + dz) / SIZE + 0.5);
  return { x, z, h, r: 85 + (hash(i, 5) / 6.2832) * 55, p: hash(i, 1), q: hash(i, 2) };
}).sort((a, b) => a.h - b.h).forEach(k => {
  if (KUNDS.length < 18 && KUNDS.every(o => Math.hypot(o.x - k.x, o.z - k.z) > 1650)) KUNDS.push(k);
});
const shore = (k, a) => k.r * (1 + 0.22 * Math.sin(2 * a + k.p) + 0.14 * Math.sin(3 * a + k.q));
// Distance to the nearest kund, as a multiple of its irregular radius.
const kundQ = (x, z) => KUNDS.reduce((best, k) => {
  const d = Math.hypot(x - k.x, z - k.z);
  return d > k.r * 4 ? best : Math.min(best, d / shore(k, Math.atan2(z - k.z, x - k.x)));
}, 9);

const DWAR = { x: 0, z: 4800 };
const TRAILS = [[0, 0, DWAR.x, DWAR.z - 250]];
KUNDS.slice(0, 10).forEach((k, i, all) => TRAILS.push(i % 3 ? [all[i - 1].x, all[i - 1].z, k.x, k.z] : [0, 0, k.x, k.z]));
const trailD = (x, z) => {
  const px = x + noise(x * 0.002, z * 0.002) * 170, pz = z + noise(z * 0.002 + 9, x * 0.002) * 170;
  let best = 100;
  for (const [ax, az, bx, bz] of TRAILS) {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(px - ax - dx * t, pz - az - dz * t));
  }
  return best;
};

const ground = heightTexture((u, v) => {
  const q = kundQ((u - 0.5) * SIZE, (v - 0.5) * SIZE);
  const basin = BASE + lerp(-30, 3, smooth(0.55, 1.18, q)) / HEIGHT;
  const x = (u - 0.5) * SIZE, z = (v - 0.5) * SIZE;
  const land = lerp(basin, natural(u, v), smooth(1.25, 2.2, q)) - 3 / HEIGHT * (1 - smooth(20, 70, trailD(x, z))) * smooth(1.2, 1.8, q);
  return lerp(BASE + 70 / HEIGHT, land, smooth(420, 1100, Math.hypot(x - DWAR.x, z - DWAR.z)));
});

// Precompute each mesh vertex height exactly as the GPU samples it.
const N = SEG + 1, H = new Float32Array(N * N);
const texel = (x, y) => ground.data[(Math.min(TEX - 1, Math.max(0, y)) * TEX + Math.min(TEX - 1, Math.max(0, x))) * 4] / 255;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i / SEG * TEX - 0.5, y = j / SEG * TEX - 0.5, x0 = Math.floor(x), y0 = Math.floor(y);
  const s = lerp(lerp(texel(x0, y0), texel(x0 + 1, y0), x - x0), lerp(texel(x0, y0 + 1), texel(x0 + 1, y0 + 1), x - x0), y - y0);
  H[j * N + i] = (s - BASE) * HEIGHT;
}

// Interpolates on the same triangle that PlaneGeometry draws.
export function getTerrainHeight(x, z) {
  const gx = Math.min(SEG - 1e-4, Math.max(0, (x / SIZE + 0.5) * SEG));
  const gz = Math.min(SEG - 1e-4, Math.max(0, (z / SIZE + 0.5) * SEG));
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * N + i;
  const a = H[k], d = H[k + 1], b = H[k + N], c = H[k + N + 1];
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}

// Soft contact shadows. The vertex shader drapes each one over the exact terrain triangles.
const heights = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType);
heights.needsUpdate = true;
const TERRAIN_GLSL = `uniform highp sampler2D uH;
float terrain(vec2 p) {
  vec2 g = clamp((p / ${SIZE}.0 + 0.5) * ${SEG}.0, 0.0, ${SEG}.0 - 0.001);
  ivec2 i = ivec2(g); vec2 f = fract(g);
  float a = texelFetch(uH, i, 0).r, d = texelFetch(uH, i + ivec2(1, 0), 0).r;
  float b = texelFetch(uH, i + ivec2(0, 1), 0).r, c = texelFetch(uH, i + ivec2(1, 1), 0).r;
  return f.x + f.y <= 1.0 ? a + (d - a) * f.x + (b - a) * f.y : c + (b - c) * (1.0 - f.x) + (d - c) * (1.0 - f.y);
}
`;
let blobMat;
function shadowMaterial() {
  if (blobMat) return blobMat;
  const cv = new OffscreenCanvas(64, 64), ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#aaa'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: new THREE.CanvasTexture(cv), transparent: true,
    opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  blobMat.onBeforeCompile = s => {
    s.uniforms.uH = { value: heights };
    s.vertexShader = TERRAIN_GLSL + s.vertexShader.replace('#include <project_vertex>', `vec4 w = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
w.y = terrain(w.xz) + 1.0;
vec4 mvPosition = viewMatrix * w;
gl_Position = projectionMatrix * mvPosition;`);
  };
  return blobMat;
}
export function createShadows(scene, count) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2), shadowMaterial(), count);
  mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.userData.noReflect = true; scene.add(mesh);
  const o = new THREE.Object3D();
  return {
    set(i, x, z, w, l = w, yaw = 0) {
      o.position.set(x, 0, z); o.rotation.y = yaw; o.scale.set(w, 1, l); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix); mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// Dust is matte; low pockets and obsidian veins are damp and glossy.
const groundRough = heightTexture((u, v) => {
  const h = ground.data[(Math.floor(v * TEX) * TEX + Math.floor(u * TEX)) * 4] / 255;
  const low = (1 - smooth(BASE - 0.09, BASE - 0.01, h)) * smooth(-0.15, 0.1, fbm(u * 18, v * 18, 3));
  const vein = smooth(0.72, 0.92, ridge(u * 14 + 5, v * 14 + 9));
  const dry = 0.9 + Math.max(-0.05, Math.min(0.05, noise(u * 110, v * 110) * 0.1));
  return lerp(lerp(dry, 0.18 + Math.abs(noise(u * 55, v * 55)) * 0.24, Math.max(low, vein)), 0.15, 1 - smooth(1.15, 1.75, kundQ((u - 0.5) * SIZE, (v - 0.5) * SIZE)));
});

// Colour by height so trenches, plains and peaks read at a glance.
function tint(data, rough) {
  const cv = new OffscreenCanvas(TEX, TEX), ctx = cv.getContext('2d'), img = ctx.createImageData(TEX, TEX);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let i = 0; i < data.length; i += 4) {
    const p = i / 4, u = (p % TEX) / TEX, v = Math.floor(p / TEX) / TEX, h = data[i] / 255;
    let c = mix([108, 80, 56], [38, 42, 50], smooth(-0.08, 0.14, fbm(u * 9, v * 9, 4)));      // basalt soil / obsidian slate
    c = mix(c, [128, 120, 110], smooth(BASE + 0.05, 0.72, h));                               // weathered grey heights
    const moss = (1 - smooth(1.5, 2.8, kundQ((u - 0.5) * SIZE, (v - 0.5) * SIZE))) * smooth(-0.1, 0.15, fbm(u * 60, v * 60, 3));
    c = mix(c, noise(u * 140, v * 140) > 0.1 ? [120, 96, 62] : [62, 98, 66], moss);         // mossy copper-green
    c = mix(c, [30, 24, 22], smooth(0.8, 0.95, ridge(u * 10 + 31, v * 22 + 8)) * 0.8);       // scorched battle ruts
    const k = (0.88 + 0.24 * Math.abs(noise(u * 180, v * 180))) * lerp(0.55, 1, smooth(0.2, 0.85, rough[i] / 255));
    img.data.set([c[0] * k, c[1] * k, c[2] * k, 255], i);
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const blobs = [];
function scatter(scene, geo, color, count, place, shade = 0) {
  const m = new THREE.InstancedMesh(geo, color.isMaterial ? color : new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide }), count);
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i++) { place(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (shade) blobs.push([o.position.x, o.position.z, shade * o.scale.x]); }
  m.receiveShadow = true; m.castShadow = false; m.userData.noReflect = true; // grass does not cast
  scene.add(m);
  return m;
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function spot() {
  let x, z;
  do { x = (rnd() - 0.5) * 2 * CFG.LIMIT; z = (rnd() - 0.5) * 2 * CFG.LIMIT; } while (Math.hypot(x, z) < 220 || Math.hypot(x, z) > CFG.LIMIT - 40 || kundQ(x, z) < 1.35 || trailD(x, z) < 60 || Math.hypot(x - DWAR.x, z - DWAR.z) < 550);
  return [x, getTerrainHeight(x, z), z];
}

// 300 embers rising from the trenches and 300 motes around the camera: one draw call, no CPU work.
function createAtmosphere(scene) {
  const pos = new Float32Array(1800), seed = new Float32Array(600);
  for (let i = 0; i < 600; i++) {
    let x = (rnd() - 0.5) * 900, y = rnd() * 130, z = (rnd() - 0.5) * 900;
    if (i < 300) {
      for (let t = 0; t < 40; t++) { [x, y, z] = spot(); if (y < -18) break; }
    }
    pos.set([x, y, z], i * 3); seed[i] = rnd() + (i < 300 ? 0 : 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const uniforms = { uTime: { value: 0 }, uGround: { value: 0 }, uScale: { value: 500 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float uTime, uGround, uScale; varying float vAlpha, vMote;
void main() {
  vMote = step(1.0, seed);
  float s = fract(seed), k = fract(uTime * (0.08 + s * 0.08) + s * 7.0);
  vec3 p = position;
  p.x += sin(uTime * 0.7 + s * 40.0) * 12.0; p.z += cos(uTime * 0.5 + s * 60.0) * 12.0;
  if (vMote > 0.5) { p.xz = mod(p.xz - cameraPosition.xz + 450.0, 900.0) + cameraPosition.xz - 450.0; p.y += uGround; }
  else p.y += k * 150.0;
  vAlpha = mix(sin(k * 3.1416), 0.25, vMote);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(24.0, mix(6.0, 1.6, vMote) * uScale / -mv.z);
}`,
    fragmentShader: `varying float vAlpha, vMote;
void main() {
  float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vAlpha;
  gl_FragColor = vec4(mix(vec3(1.0, 0.33, 0.08), vec3(1.0, 0.85, 0.6), vMote), a);
  gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(2.2));
  #include <colorspace_fragment>
}` }));
  points.frustumCulled = false; points.userData.noReflect = true; scene.add(points);
  return (t, ground, scale) => { uniforms.uTime.value = t; uniforms.uGround.value = ground; uniforms.uScale.value = scale; };
}

// Soft additive light volume, used by the sun shafts and the Rath braziers.
export const glowTime = { value: 0 };
export const glowMaterial = (color, strength, torch) => new THREE.ShaderMaterial({
  uniforms: { uTime: glowTime, uColor: { value: color }, uStrength: { value: strength }, uTorch: { value: torch } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float flame; uniform float uTorch; varying vec2 vUv; varying float vFace, vFade, vPhase, vFlame;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  #endif
  vec4 w = m * vec4(position, 1.0);
  vec3 v = cameraPosition - w.xyz; float d = length(v);
  vUv = uv; vFlame = flame; vPhase = (m[3].x + m[3].z) * 0.01;
  vFace = abs(dot(normalize(mat3(m) * normal), v / d));
  vFade = smoothstep(10.0, mix(320.0, 50.0, uTorch), d) * exp(-d * d * 0.00000015);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: `uniform float uTime, uStrength, uTorch; uniform vec3 uColor; varying vec2 vUv; varying float vFace, vFade, vPhase, vFlame;
void main() {
  float shaft = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float pulse = mix(0.75 + 0.25 * sin(uTime * 0.35 + vPhase), 0.82 + 0.18 * sin(uTime * 17.0) * sin(uTime * 29.0), uTorch);
  float a = vFace * vFace * mix(shaft, vUv.y * vUv.y, uTorch) * uStrength * vFade * pulse;
  if (vFlame > 0.5) a = (1.0 - vUv.y * 0.6) * pulse;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.62, 0.18), vFlame), a);
  #include <colorspace_fragment>
}` });

// Twelve shafts: one over each kund and three around the central plain.
function createShafts(scene) {
  const spots = KUNDS.slice(0, 9).map(k => [k.x, k.z]).concat([[260, 320], [-420, 120], [80, -480]]);
  const geo = new THREE.CylinderGeometry(0.4, 1, 1, 24, 1, true).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, glowMaterial(scene.userData.sunColor, 0.27, 0), spots.length);
  const o = new THREE.Object3D();
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.39, 0.84, 0.38).normalize());
  spots.forEach(([x, z], i) => {
    const r = 70 + rnd() * 70;
    o.position.set(x, -30, z); o.scale.set(r, 900 + rnd() * 300, r); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  });
  mesh.frustumCulled = false; mesh.userData.noReflect = true; scene.add(mesh);
}

// Normal map from any tileable height function.
function normalFrom(size, strength, fn) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = fn(x / size, y / size);
  const at = (x, y) => h[((y + size) % size) * size + (x + size) % size];
  const cv = new OffscreenCanvas(size, size), ctx = cv.getContext('2d'), img = ctx.createImageData(size, size), n = new THREE.Vector3();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    n.set((at(x - 1, y) - at(x + 1, y)) * strength, (at(x, y + 1) - at(x, y - 1)) * strength, 1).normalize();
    img.data.set([(n.x + 1) * 127.5, (n.y + 1) * 127.5, (n.z + 1) * 127.5, 255], (y * size + x) * 4);
  }
  ctx.putImageData(img, 0, 0);
  return repeating(new THREE.CanvasTexture(cv), 2, 2);
}
const dataTexture = (size, fill) => {
  const cv = new OffscreenCanvas(size, size), ctx = cv.getContext('2d'), img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) img.data.set([...fill(x / size, y / size), 255], (y * size + x) * 4);
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
};

// Four-surface splat: soil is the base; r = bedrock, g = moss and mud, b = molten fissure.
function splatGround(material) {
  const splat = dataTexture(1024, (u, v) => {
    const h = ground.data[(Math.floor(v * TEX) * TEX + Math.floor(u * TEX)) * 4] / 255;
    const q = kundQ((u - 0.5) * SIZE, (v - 0.5) * SIZE), n = fbm(u * 70, v * 70, 3);
    const rock = smooth(BASE + 0.05, BASE + 0.2, h + n * 0.16);
    const moss = 1 - smooth(1.2, 2.1, q + n);
    const lava = (1 - smooth(BASE - 0.11, BASE - 0.06, h)) * smooth(1.8, 2.4, q);
    return [rock * 255, moss * 255, lava * 255];
  });
  // Tileable detail: r = dried-mud cracks from cell edges, g = grain.
  const cell = (i, j) => [i + hash((i + 12) % 12, (j + 12) % 12) / 6.2832, j + hash((j + 12) % 12, (i + 12) % 12) / 6.2832];
  const detail = repeating(dataTexture(512, (u, v) => {
    const x = u * 12 + noise(u * 48, v * 48, 48) * 0.18, y = v * 12 + noise(u * 48 + 7, v * 48, 48) * 0.18;
    let a = 9, b = 9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const [px, py] = cell(Math.floor(x) + i, Math.floor(y) + j), d = Math.hypot(x - px, y - py);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return [smooth(0.01, 0.09, b - a) * 255, (0.5 + noise(u * 128, v * 128, 128) * 0.7) * 255, 0];
  }), 1, 1);
  material.onBeforeCompile = s => {
    const trail = dataTexture(1024, (u, v) => { const d = trailD((u - 0.5) * SIZE, (v - 0.5) * SIZE) * 2.55; return [d, d, d]; });
    Object.assign(s.uniforms, { uTrail: { value: trail }, uSplat: { value: splat }, uDetail: { value: detail }, uTime: glowTime });
    s.vertexShader = 'varying vec2 vGround;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = 'uniform sampler2D uSplat, uDetail, uTrail; uniform float uTime; varying vec2 vGround;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 sp = texture2D(uSplat, vMapUv).rgb;
float crack = texture2D(uDetail, vGround / 260.0).r, grain = texture2D(uDetail, vGround / 41.0).g;
// Paired wheel ruts, 36 units apart, winding across the plains.
float path = mod(vGround.x + 300.0 * sin(vGround.y * 0.0016) + 90.0 * sin(vGround.y * 0.006), 1900.0) - 950.0;
float rut = (1.0 - smoothstep(2.5, 6.0, abs(abs(path) - 18.0))) * (1.0 - sp.r) * (1.0 - sp.g);
diffuseColor.rgb *= mix(0.45 + 0.55 * crack, 1.0, max(sp.r, sp.g)) * (0.65 + 0.7 * grain) * (1.0 - 0.45 * rut);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.027, 0.036) * (0.5 + grain * 1.5), sp.r * 0.75);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.022, 0.012), vec3(0.04, 0.12, 0.035), smoothstep(0.4, 0.65, grain)), sp.g);
float td = texture2D(uTrail, vMapUv).r * 100.0;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.085, 0.05) * (0.6 + grain) * (1.0 - 0.5 * (1.0 - smoothstep(3.0, 8.0, abs(td - 18.0)))), 1.0 - smoothstep(28.0, 46.0, td));`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(0.92, 0.35, sp.r), 0.18, sp.g);`)
      .replace('#include <emissivemap_fragment>',
        'float vein = 1.0 - smoothstep(0.04, 0.4, texture2D(uDetail, vGround / 330.0).r);\ntotalEmissiveRadiance = vec3(1.0, 0.36, 0.03) * sp.b * vein * (1.6 + 0.5 * sin(uTime * 1.7 + vGround.x * 0.02));');
  };
}

// Gravel and twigs wrap around the camera, so the ground is detailed everywhere at low cost.
function groundLitter(scene, geo, color, count) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });
  material.onBeforeCompile = s => {
    s.uniforms.uH = { value: heights };
    s.vertexShader = TERRAIN_GLSL + s.vertexShader.replace('#include <project_vertex>', `vec2 home = instanceMatrix[3].xz;
vec2 at = mod(home - cameraPosition.xz + 450.0, 900.0) + cameraPosition.xz - 450.0;
vec4 w = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
w.xz += at - home;
float fade = 1.0 - smoothstep(360.0, 450.0, distance(at, cameraPosition.xz));
w.y = terrain(at) + w.y * fade - (1.0 - fade) * 4.0;
vec4 mvPosition = viewMatrix * w;
gl_Position = projectionMatrix * mvPosition;`);
  };
  const mesh = new THREE.InstancedMesh(geo, material, count), o = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const s = 0.35 + rnd() * rnd() * 1.4;
    o.position.set(rnd() * 900, 0.5, rnd() * 900); o.rotation.set(0, rnd() * 6.283, 0); o.scale.setScalar(s); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.frustumCulled = false; mesh.userData.noReflect = true; scene.add(mesh);
}

export function buildWorld(scene) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    map: tint(ground.data, groundRough.data), emissive: 0xffa52a, emissiveIntensity: 1.5,
    emissiveMap: heightTexture((u, v) => {
      const h = ground.data[(Math.floor(v * TEX) * TEX + Math.floor(u * TEX)) * 4] / 255;
      return smooth(0.86, 0.97, ridge(u * 26 + 2, v * 26 + 4)) * (1 - smooth(BASE - 0.1, BASE - 0.05, h))
        * smooth(1.8, 2.3, kundQ((u - 0.5) * SIZE, (v - 0.5) * SIZE));
    }).tex,
    roughnessMap: groundRough.tex, normalMap: normals(72, 72), normalScale: NS, aoMapIntensity: 1.25,
    aoMap: aoFrom(ground.data, false, 1.6, (u, v) => 1 - 0.45 * smooth(CFG.LIMIT - 250, CFG.LIMIT + 100, Math.hypot(u - 0.5, v - 0.5) * SIZE)), displacementMap: ground.tex, displacementScale: HEIGHT,
    displacementBias: -BASE * HEIGHT, flatShading: true, roughness: 1, metalness: 0.08
  }));
  g.setAttribute('uv2', g.attributes.uv);
  splatGround(floor.material);
  floor.receiveShadow = true;
  floor.frustumCulled = false;
  scene.add(floor);

  const { WALL_R: R, WALL_H: WH } = CFG;
  const wg = new THREE.CylinderGeometry(R, R, WH, 384, 40, true), p = wg.attributes.position, shades = [];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), u = a / 6.283185 + 0.5;
    let y = p.getY(i);
    const crag = ridge(u * 96, y * 0.006, 96), fine = fbm(u * 256, y * 0.03, 3, 256);
    const layer = (y + 40 * noise(u * 64, y * 0.004, 64)) / 85, ledge = smooth(0.55, 0.95, layer - Math.floor(layer));
    const r = R + 120 - crag * 190 - ledge * 60 - fine * 22;
    if (y > WH / 2 - 1) y += noise(u * 40, 3, 40) * 150 + noise(u * 130, 9, 130) * 60;
    p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    const band = 0.75 + 0.35 * Math.abs(noise(Math.floor(layer) * 0.73, 5.5));
    const ao = (0.3 + 0.7 * smooth(-280, 40, y)) * (0.55 + 0.45 * Math.max(crag, ledge));
    shades.push(band * ao, band * ao * 0.94, band * ao * 0.9);
  }
  wg.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  const strata = normalFrom(512, 5, (u, v) => ridge(u * 8, v * 8, 8) * 0.6 + Math.abs(fbm(u * 4, v * 32, 3, 32)));
  const cliffNormals = strata.clone(); cliffNormals.repeat.set(64, 3);
  const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x8a817b, vertexColors: true, flatShading: true,
    side: THREE.DoubleSide, roughness: 0.75, metalness: 0.12, normalMap: cliffNormals, normalScale: new THREE.Vector2(2.2, 2.2) }));
  wall.position.y = WH / 2 - 130; wall.frustumCulled = false;
  scene.add(wall);

  // Nature: noise-displaced meshes. Collision radii are measured from those meshes.
  const pack = geos => {
    const pos = [], uv = [];
    for (let g of geos) { g = g.index ? g.toNonIndexed() : g; pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.computeVertexNormals(); return out;
  };
  const craggy = (g, amp, f) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * noise(x * f + z * f * 0.7, y * f - z * f * 0.5);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    return g;
  };
  const radiusIn = (g, lo, hi) => {
    const p = g.attributes.position; let sum = 0, n = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) >= lo && p.getY(i) <= hi) { sum += Math.hypot(p.getX(i), p.getZ(i)); n++; }
    return sum / n;
  };
  const std = o => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9, ...o });
  // Wind sway for leaves and grass; leaves also glow when backlit by the sun.
  const sway = (material, amp, height) => {
    material.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: glowTime, uAmp: { value: amp }, uH: { value: height } });
      s.vertexShader = 'uniform float uTime, uAmp, uH;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float ph = instanceMatrix[3].x * 0.031 + instanceMatrix[3].z * 0.047;
float bend = uAmp * clamp(position.y / uH, 0.0, 1.0);
transformed.x += bend * sin(uTime * 1.5 + ph + position.z * 0.07);
transformed.z += bend * 0.6 * sin(uTime * 2.1 + ph + position.x * 0.09);`);
      if (material.isMeshStandardMaterial) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#ifdef USE_COLOR
float shade = min(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * 9.0, 1.4);
diffuseColor.rgb = shade * vColor * vec3(0.8, 1.0, 1.7); // offsets the warm sun
#endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * (0.07 + directionalLights[0].color * vec3(0.7, 0.8, 0.6) * 0.6 *
  pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0), 3.0));`);
    };
    return material;
  };

  // Bark: grooves run along each tube (uv.x is length, uv.y goes around).
  const bark = repeating(heightTexture((u, v) => {
    const g = Math.abs(fbm(u * 3, v * 16, 3, 16));
    const knot = smooth(0.45, 0.7, noise(u * 8, v * 8, 8));
    return 0.15 + smooth(0.0, 0.22, g) * 0.75 + noise(u * 64, v * 64, 64) * 0.12 - knot * 0.35;
  }).tex, 2, 1);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x8a6c55, map: bark, bumpMap: bark, bumpScale: 2.0, roughness: 1,
    aoMap: bark, aoMapIntensity: 1,
    roughnessMap: repeating(heightTexture((u, v) => 0.9 + noise(u * 24, v * 24, 24) * 0.07).tex, 2, 1) });
  barkMat.onBeforeCompile = s => { // moss on the side facing away from the sun
    s.vertexShader = 'varying float vMoss;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 wn = normalize(mat3(instanceMatrix) * objectNormal);
vMoss = smoothstep(0.2, 0.9, dot(wn.xz, vec2(-0.72, -0.7))) * (0.6 + 0.4 * sin(position.y * 0.31 + position.x));
vMoss = max(vMoss, (1.0 - smoothstep(3.0, 24.0, position.y)) * (0.55 + 0.3 * sin(position.x * 0.9 + position.z)));`);
    s.fragmentShader = 'varying float vMoss;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.13, 0.03), clamp(vMoss, 0.0, 0.8));`);
  };

  // 256px leaf spray: twigs with jagged, veined leaves.
  const leafCanvas = new OffscreenCanvas(512, 512), lc = leafCanvas.getContext('2d');
  lc.scale(2, 2);
  for (let i = 0; i < 160; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 100, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
    lc.strokeStyle = '#4a3522'; lc.lineWidth = 2;
    if (i % 5 === 0) { lc.beginPath(); lc.moveTo(128, 128); lc.lineTo(x, y); lc.stroke(); }
    lc.save(); lc.translate(x, y); lc.rotate(a + rnd() - 0.5); lc.scale(0.75, 0.75);
    lc.fillStyle = `hsl(${65 + rnd() * 55}, ${35 + rnd() * 20}%, ${22 + rnd() * 20}%)`;
    lc.beginPath(); lc.moveTo(-18, 0);
    for (const [px, py] of [[-10, -6], [-6, -5], [0, -10], [5, -7], [19, 0], [5, 7], [0, 10], [-6, 5], [-10, 6]]) lc.lineTo(px, py);
    lc.fill();
    lc.strokeStyle = '#b5bd78'; lc.lineWidth = 1; lc.beginPath(); lc.moveTo(-16, 0); lc.lineTo(15, 0); lc.stroke();
    lc.restore();
  }
  const leafTex = new THREE.CanvasTexture(leafCanvas); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;
  const leafMat = sway(new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 }), 3.5, 90);

  const join = geos => {
    const data = { position: [], normal: [], uv: [] };
    for (let g of geos) { g = g.index ? g.toNonIndexed() : g; for (const k in data) for (const v of g.attributes[k].array) data[k].push(v); }
    const out = new THREE.BufferGeometry();
    for (const k in data) out.setAttribute(k, new THREE.Float32BufferAttribute(data[k], k === 'uv' ? 2 : 3));
    return out;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const tube = (points, r0, r1, seg = 6, rad = 7) => { // curved, tapered, grooved
    const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, c = curve.getPointAt(t);
      for (let j = 0; j <= rad; j++) {
        const n = i * (rad + 1) + j, r = (r0 + (r1 - r0) * t) * (1 + 0.16 * Math.sin((j % rad) / rad * 18.85 + t * 5));
        v.fromBufferAttribute(p, n).sub(c).multiplyScalar(r).add(c); p.setXYZ(n, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals(); return g;
  };
  const species = (banyan, titan) => {
    const wood = [tube([V(0, -3, 0), V(3, 22, -2), V(-3, 44, 3), V(1, 66, 0)], 9, 5, 8, 12)], tips = [], props = [];
    for (let k = 0; k < 5; k++) { // flared roots
      const a = k * 1.257 + rnd(), c = Math.cos(a), s = Math.sin(a);
      wood.push(tube([V(0, 11, 0), V(c * 8, 2, s * 8), V(c * 22, -4, s * 22)], 6.5, 1, 5, 7));
    }
    const forks = banyan ? 5 : 4;
    for (let k = 0; k < forks; k++) {
      const a = k * 6.283 / forks + rnd() * 0.7, c = Math.cos(a), s = Math.sin(a);
      const reach = banyan ? 55 : 32, rise = banyan ? 26 : 48;
      const mid = V(c * reach * 0.45 - s * 8, 62 + rise * 0.7, s * reach * 0.45 + c * 8);
      const end = V(c * reach, 62 + rise + rnd() * 12, s * reach);
      const side = V(mid.x - s * 22, mid.y + 14, mid.z + c * 22);
      wood.push(tube([V(0, 58 + k * 2, 0), mid, end], 3.2, 1.2), tube([mid, side], 1.9, 1.2, 3, 5));
      tips.push(end, mid, side);
      if (banyan && k < 3) { wood.push(tube([mid, V(mid.x * 1.08, mid.y / 2, mid.z * 1.08), V(mid.x, -5, mid.z)], 1.2, 2, 6, 5)); props.push([mid.x, mid.z]); }
    }
    if (titan) { // buttress roots and hanging vines
      for (let k = 0; k < 7; k++) {
        const a = k * 0.898 + rnd() * 0.4, c = Math.cos(a), s = Math.sin(a);
        wood.push(tube([V(0, 30, 0), V(c * 11, 8, s * 11), V(c * 28, -5, s * 28)], 5, 0.6, 5, 5));
      }
      for (const t of tips) wood.push(tube([t, V(t.x + 3, t.y - 18, t.z - 2), V(t.x, t.y - 34 - rnd() * 16, t.z)], 0.35, 0.2, 3, 3));
    }
    const cards = [];
    for (const tip of tips) for (let n = 0; n < 5; n++) {
      const g = new THREE.PlaneGeometry(36 + n * 3, 34 + n * 2).rotateZ(rnd() * 6.28).rotateX((rnd() - 0.5) * 2).rotateY(n * 0.8 + rnd())
        .translate(tip.x + (rnd() - 0.5) * 16, tip.y + rnd() * 10, tip.z + (rnd() - 0.5) * 16);
      const p = g.attributes.position, nr = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i) - 55, p.getZ(i)).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
      cards.push(g);
    }
    return { parts: [[join(wood), barkMat], [join(cards), leafMat]], props };
  };

  // Forest hierarchy: 240 trees. X is the former largest banyan scale.
  const X = 2.5, titans = [], standard = [], saplings = [];
  const plant = (list, count, gap, scale) => {
    for (let t = 0; t < 30000 && list.length < count; t++) {
      const [x, y, z] = spot(), s = scale();
      if (kundQ(x, z) < (s > 1 ? 2 : 1.35) || trailD(x, z) < (s > 1 ? 90 : 60)) continue;
      if ([...titans, ...standard, ...saplings].every(g => Math.hypot(g.x - x, g.z - z) > (g.s > X * 1.5 ? Math.max(gap, 650) : gap)))
        list.push({ x, y, z, s, yaw: rnd() * 6.283 });
    }
  };
  plant(titans, 36, 1200, () => X * (1.6 + rnd() * 0.4)); // 15%
  plant(standard, 156, 480, () => X * (0.95 + rnd() * 0.05)); // 80%
  plant(saplings, 48, 250, () => X * 0.35); // 5%
  let leafIndex = 0;
  for (const [kind, list] of [[species(true, true), titans], [species(true), standard], [species(false), saplings]]) {
    const young = list === saplings;
    for (const [geo, material] of kind.parts) {
      const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
      list.forEach((g, i) => { o.position.set(g.x, g.y - 4 * g.s, g.z); o.rotation.y = g.yaw; o.scale.setScalar(g.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      if (material === leafMat) { // 60% green, 30% golden-olive, 10% rare accent
        const palette = [[0x1e5631, 0x2a6f3b, 0x184a2c], [0x6b7028, 0x8a6d2b, 0x5c682a], [0x8f2d24, 0xa84a20, 0x245c58]];
        list.forEach((g, i) => {
          const n = leafIndex++, mix = (n * 37) % 100;
          m.setColorAt(i, new THREE.Color(palette[mix < 60 ? 0 : mix < 90 ? 1 : 2][(n + Math.floor(n / 100)) % 3]));
        });
      }
      m.castShadow = !young; m.receiveShadow = true; m.userData = { cull: 3800 }; scene.add(m);
    }
    for (const { x, z, s, yaw } of list) {
      colliders.push({ x, z, r: 9.5 * s, hard: true });
      for (const [px, pz] of kind.props)
        colliders.push({ x: x + (px * Math.cos(yaw) + pz * Math.sin(yaw)) * s, z: z + (pz * Math.cos(yaw) - px * Math.sin(yaw)) * s, r: 2.5 * s, hard: true });
      blobs.push([x, z, 70 * s]);
    }
  }
  const shrub = join([0, 1.05, 2.1].map(a => new THREE.PlaneGeometry(30, 24).translate(0, 10, 0).rotateY(a)));
  scatter(scene, shrub, sway(new THREE.MeshStandardMaterial({ map: leafTex, color: 0xb9b48a, alphaTest: 0.45, side: THREE.DoubleSide }), 1.5, 20), 1800, o => {
    const [x, y, z] = spot(); o.position.set(x, y - 2, z); o.rotation.y = rnd() * 6; o.scale.setScalar(0.5 + rnd());
  }, 22);
// Only large scenery casts shadows and appears in reflections.
  const solid = mesh => {
    mesh.castShadow = true;
    const m = new THREE.Matrix4(), moss = new THREE.Color(0.5, 1.15, 0.45), bare = new THREE.Color(1, 1, 1);
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); mesh.setColorAt(i, kundQ(m.elements[12], m.elements[14]) < 3.2 ? moss : bare); }
  };
  const boulder = new THREE.DodecahedronGeometry(12, 2), bp = boulder.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), a = x * 0.11 + z * 0.07, b = y * 0.11 - z * 0.08;
    const k = 0.78 + ridge(a, b) * 0.35 + noise(a * 3, b * 3) * 0.18 + (Math.floor(y / 3.5 + 20) % 2 ? 0.08 : -0.04);
    bp.setXYZ(i, x * k, y * k, z * k);
  }
  const rockR = radiusIn(boulder, -5, 7);
  solid(scatter(scene, boulder, std({ color: 0x5c5a58, metalness: 0.2, roughnessMap: repeating(rockRough.clone(), 2, 2), roughness: 1,
    normalMap: normalFrom(256, 4, (u, v) => ridge(u * 6, v * 6, 6) + fbm(u * 3, v * 24, 3, 24)), normalScale: new THREE.Vector2(2.8, 2.8) }), 800, o => {
    const [x, y, z] = spot(), s = 0.6 + rnd() * rnd() * 3.5;
    o.position.set(x, y + 2 * s, z); o.scale.set(s, s * (0.6 + rnd() * 0.6), s); o.rotation.set(0, rnd() * 6, 0);
    colliders.push({ x, z, r: rockR * s });
  }, 36));
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-6,0,0, -2,0,0, -5,11,2, -2,0,0, 2,0,0, 0,15,0, 2,0,0, 6,0,0, 6,10,-2, 0,0,-5, 0,0,-1, 1,12,-4], 3));
  blade.computeVertexNormals();
  scatter(scene, blade, sway(new THREE.MeshLambertMaterial({ color: 0x8c7a3e, side: THREE.DoubleSide }), 4, 15), 12000, o => {
    const [x, y, z] = spot(); o.position.set(x, y - 1, z); o.rotation.y = rnd() * 6; o.scale.setScalar(0.5 + rnd());
  }, 18);
  // Mossy stones on the banks and reeds at the water's edge.
  const bank = (o, q) => {
    const k = KUNDS[Math.floor(rnd() * KUNDS.length)], a = rnd() * 6.283, d = shore(k, a) * q;
    const x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d;
    o.position.set(x, getTerrainHeight(x, z), z); o.rotation.y = rnd() * 6;
  };
  scatter(scene, new THREE.DodecahedronGeometry(8), new THREE.MeshStandardMaterial({ color: 0x3f5a36, flatShading: true, roughness: 0.35 }), 270, o => {
    bank(o, 1.06 + rnd() * 0.22); o.scale.set(0.5 + rnd(), 0.4 + rnd() * 0.5, 0.5 + rnd());
    colliders.push({ x: o.position.x, z: o.position.z, r: 4 * (o.scale.x + o.scale.z) });
  }, 26);
  scatter(scene, blade, sway(new THREE.MeshLambertMaterial({ color: 0x5f7d3a, side: THREE.DoubleSide }), 4, 15), 600, o => { bank(o, 0.86 + rnd() * 0.18); o.scale.set(0.5, 1.4 + rnd() * 1.6, 0.5); });
  // Rubble at boulder bases, then the camera-following gravel and twigs.
  const rocks = colliders.filter(c => !c.hard);
  const chip = new THREE.DodecahedronGeometry(3, 0).scale(1.3, 0.65, 1);
  scatter(scene, chip, std({ color: 0x66605a }), 1800, (o, i) => {
    const c = rocks[i % rocks.length], a = rnd() * 6.283, d = c.r * (0.95 + rnd() * 0.8);
    const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    o.position.set(x, getTerrainHeight(x, z) + 0.5, z); o.rotation.set(rnd(), rnd() * 6, rnd()); o.scale.setScalar(0.5 + rnd() * 1.6);
  });
  groundLitter(scene, chip, 0x6e665e, 3500);
  groundLitter(scene, new THREE.CylinderGeometry(0.25, 0.5, 11, 4).rotateZ(Math.PI / 2), 0x3d2b1c, 700);
  // Ruins: one landmark per 1900-unit cell, so every region is recognisable.
  const columns = [], arches = [], stelae = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const x = i * 1900 + (rnd() - 0.5) * 900, z = j * 1900 + (rnd() - 0.5) * 900, a = rnd() * 6.283, d = Math.hypot(x, z);
    if (d < 350 || d > CFG.LIMIT - 250 || kundQ(x, z) < 2) continue;
    const kind = arches.length + stelae.length * 2 + columns.length, t = Math.abs(i * 2 + j) % 3;
    if (t === 0) { arches.push([x, z, a]); for (const s of [-45, 45]) columns.push([x + Math.cos(a) * s, z - Math.sin(a) * s, 105]); }
    else if (t === 1) stelae.push([x, z, a]);
    else for (let n = 0; n < 5; n++) columns.push([x + Math.cos(n * 1.26 + kind) * 90, z + Math.sin(n * 1.26 + kind) * 90, 25 + rnd() * 75]);
  }
  const ruin = std({ color: 0x79806a, normalMap: normals(2, 2), normalScale: NS });
  const baked = [], matrix = new THREE.Matrix4();
  const ruins = (geo, list, r, shade, place) => {
    const m = scatter(scene, geo, ruin, list.length, (o, i) => { o.position.set(list[i][0], getTerrainHeight(list[i][0], list[i][1]) - 5, list[i][1]); place(o, list[i]); }, shade);
    for (let i = 0; i < list.length; i++) { m.getMatrixAt(i, matrix); baked.push(geo.clone().applyMatrix4(matrix)); }
    scene.remove(m);
    if (r) for (const [x, z] of list) colliders.push({ x, z, r, hard: true });
  };
  ruins(craggy(new THREE.CylinderGeometry(11, 13, 110, 10, 6).translate(0, 55, 0), 0.07, 0.11), columns, 12.5, 40,
    (o, c) => o.scale.set(1, c[2] / 105, 1));
  ruins(craggy(new THREE.TorusGeometry(45, 10, 7, 18, Math.PI).translate(0, 108, 0), 0.06, 0.1), arches, 0, 0, (o, c) => o.rotation.y = c[2]);
  ruins(craggy(new THREE.CylinderGeometry(9, 18, 130, 4, 7).translate(0, 60, 0), 0.14, 0.07), stelae, 16, 55,
    (o, c) => o.rotation.set(0.08, c[2], 0.06));
  const yaksha = mergeGeometries([new THREE.BoxGeometry(44, 14, 44).translate(0, 7, 0), new THREE.CylinderGeometry(11, 17, 55, 8).translate(0, 40, 0),
    new THREE.BoxGeometry(42, 12, 18).translate(0, 66, 0), new THREE.SphereGeometry(11, 8, 6).translate(0, 82, 0), new THREE.ConeGeometry(11, 20, 8).translate(0, 101, 0)]);
  const statues = [], rows = [];
  TRAILS.slice(1).forEach(([ax, az, bx, bz], i) => {
    const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    statues.push([mx + nx * 200, mz + nz * 200, Math.atan2(-nx, -nz)]);
    if (i % 3 === 0) for (let n = -3; n <= 3; n++) rows.push([mx - nx * 220 + nz * n * 60, mz - nz * 220 - nx * n * 60, n % 3 ? 100 : 45]);
  });
  ruins(yaksha, statues, 24, 70, (o, c) => o.rotation.y = c[2]);
  ruins(craggy(new THREE.CylinderGeometry(11, 13, 110, 10, 6).translate(0, 55, 0), 0.07, 0.11), rows, 12.5, 40, (o, c) => o.scale.set(1, c[2] / 105, 1));
  const ruinMesh = new THREE.Mesh(mergeGeometries(baked), ruin);
  ruinMesh.receiveShadow = true; scene.add(ruinMesh);
  // Lok-Dwar: the Naga-Torana gate to Rasatal, on its plateau.
  const gy = 66, at = g => g.translate(DWAR.x, gy, DWAR.z), parts = [];
  for (const s of [-1, 1]) {
    parts.push(at(new THREE.CylinderGeometry(38, 55, 420, 8).translate(s * 180, 210, 0)), at(new THREE.SphereGeometry(48, 10, 6).scale(1, 1.4, 0.5).translate(s * 180, 475, 0)),
      at(new THREE.ConeGeometry(20, 60, 6).translate(s * 180, 560, 0)), at(new THREE.CylinderGeometry(30, 18, 40, 8).translate(s * 300, 20, -60)));
    colliders.push({ x: DWAR.x + s * 180, z: DWAR.z, r: 55, hard: true }, { x: DWAR.x + s * 300, z: DWAR.z - 60, r: 30, hard: true });
  }
  parts.push(at(new THREE.TorusGeometry(180, 34, 8, 32, Math.PI).translate(0, 400, 0)), at(new THREE.TorusGeometry(140, 12, 6, 32, Math.PI).translate(0, 390, 0)));
  const gate = new THREE.Mesh(mergeGeometries(parts), ruin); gate.castShadow = gate.receiveShadow = true; scene.add(gate);
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(135, 48), new THREE.ShaderMaterial({ uniforms: { uTime: glowTime }, transparent: true,
    depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
void main() {
  float r = length(vUv) * 2.0, a = atan(vUv.y, vUv.x);
  float swirl = 0.5 + 0.5 * sin(a * 5.0 + r * 16.0 - uTime * 2.5);
  float runes = step(0.82, r) * step(r, 0.94) * step(0.3, sin(a * 28.0 + uTime) * sin(a * 11.0));
  gl_FragColor = vec4(mix(vec3(0.02, 0.6, 0.3), vec3(1.0, 0.7, 0.15), swirl * r), (swirl * 0.65 + 0.2 + runes) * (1.0 - smoothstep(0.9, 1.0, r)));
  #include <colorspace_fragment>
}` }));
  vortex.position.set(DWAR.x, gy + 250, DWAR.z); scene.add(vortex);
  const fire = new THREE.MeshBasicMaterial({ color: 0xff8a20, fog: false });
  scene.add(new THREE.Mesh(mergeGeometries([-1, 1].map(s => at(new THREE.ConeGeometry(22, 70, 8).translate(s * 300, 72, -60)))), fire));
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(14, 40, 1500, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x2fd58a,
    transparent: true, opacity: 0.16, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  beacon.position.set(DWAR.x, gy + 1100, DWAR.z); scene.add(beacon); // visible from across the map

  // Crystals at the cliff base, ferns in the undergrowth, tall grass meadows for cover.
  scatter(scene, new THREE.OctahedronGeometry(8).scale(0.6, 2.4, 0.6), new THREE.MeshStandardMaterial({ color: 0x2a7f78, emissive: 0x1fbfa0,
    emissiveIntensity: 0.9, roughness: 0.15, flatShading: true }), 280, (o, i) => {
    const a = Math.floor(i / 7) * 2.4 + rnd() * 0.02, d = 6480 + rnd() * 80, x = Math.cos(a) * d, z = Math.sin(a) * d;
    o.position.set(x, getTerrainHeight(x, z) + 6, z); o.rotation.set(rnd() - 0.5, rnd() * 6, rnd() - 0.5); o.scale.setScalar(0.6 + rnd() * 2);
  });
  const fronds = join([0, 1, 2, 3, 4].map(n => new THREE.PlaneGeometry(10, 26).translate(0, 13, 0).rotateX(0.9).rotateY(n * 1.257)));
  scatter(scene, fronds, sway(new THREE.MeshStandardMaterial({ map: leafTex, color: 0x9fd08a, alphaTest: 0.4, side: THREE.DoubleSide }), 1.5, 14), 2400, o => {
    const [x, y, z] = spot(); o.position.set(x, y - 1, z); o.scale.setScalar(0.6 + rnd());
  }).userData = { cull: 1600 };
  const meadows = Array.from({ length: 60 }, spot);
  scatter(scene, blade, sway(new THREE.MeshLambertMaterial({ color: 0xb09445, side: THREE.DoubleSide }), 7, 15), 9000, (o, i) => {
    const [mx, , mz] = meadows[i % 60], a = rnd() * 6.283, d = Math.sqrt(rnd()) * 150, x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d;
    o.position.set(x, getTerrainHeight(x, z) - 1, z); o.rotation.y = rnd() * 6; o.scale.set(1.2, 2 + rnd() * 1.6, 1.2);
  }).userData = { cull: 1600 };
  // Polished pillars and obsidian outcrops around each kund, in one instanced mesh.
  const prism = new THREE.CylinderGeometry(0.75, 1, 1, 6).translate(0, 0.5, 0);
  const polished = new THREE.MeshPhysicalMaterial({ flatShading: true, roughness: 0.32, metalness: 0.15,
    clearcoat: 0.75, clearcoatRoughness: 0.2 });
  const monuments = scatter(scene, prism, polished, KUNDS.length * 9, (o, i) => {
    const k = KUNDS[Math.floor(i / 9)], n = i % 9, pillar = n < 3;
    const a = k.p + (pillar ? n * 2.094 : rnd() * 6.283), d = shore(k, a) * (pillar ? 1.5 : 1.28 + rnd() * 0.3);
    const x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d;
    o.position.set(x, getTerrainHeight(x, z) - 4, z);
    if (pillar) { o.rotation.set(0, a, 0); o.scale.set(9, 75 + rnd() * 35, 9); }
    else { o.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6, (rnd() - 0.5) * 0.9); o.scale.set(5 + rnd() * 6, 14 + rnd() * 24, 5 + rnd() * 6); }
    colliders.push({ x, z, r: o.scale.x * 0.92, hard: true });
  }, 3.4);
  const stone = new THREE.Color(0x8d7f78), obsidian = new THREE.Color(0x100b16);
  for (let i = 0; i < KUNDS.length * 9; i++) monuments.setColorAt(i, i % 9 < 3 ? stone : obsidian);
  const ground2 = createShadows(scene, blobs.length);
  blobs.forEach(([x, z, d], i) => ground2.set(i, x, z, d));

  // One mesh at one level: all kunds share a single reflection pass.
  // One merged mesh keeps a single reflection pass; each kund owns a vertex range that can shrink.
  const verts = [], index = [], ranges = [];
  KUNDS.forEach(k => {
    const pts = Array.from({ length: 25 }, (_, i) => {
      const a = i / 24 * Math.PI * 2, d = shore(k, a) * 1.12;
      return new THREE.Vector2(k.x + Math.cos(a) * d, -(k.z + Math.sin(a) * d));
    });
    const s = new THREE.Shape(); s.moveTo(pts[0].x, pts[0].y); s.splineThru(pts.slice(1));
    const g = new THREE.ShapeGeometry(s, 6), first = verts.length / 3;
    verts.push(...g.attributes.position.array); index.push(...Array.from(g.index.array, i => i + first));
    ranges.push([first, g.attributes.position.count]);
  });
  const geo = new THREE.BufferGeometry();
  geo.setIndex(index); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(verts.filter((_, i) => i % 3 !== 2), 2));

  // Kund manager: active ponds follow the number of players and bots (4 to 18).
  const fill = new Float32Array(KUNDS.length), active = new Set();
  let first = true;
  function populate(entities, px, pz, dt) {
    const count = Math.max(4, Math.min(KUNDS.length, entities));
    const far = i => Math.hypot(KUNDS[i].x - px, KUNDS[i].z - pz);
    while (active.size < count) active.add(KUNDS.map((_, i) => i).filter(i => !active.has(i)).sort((a, b) => far(a) - far(b))[0]);
    while (active.size > count) active.delete([...active].sort((a, b) => far(b) - far(a))[0]);
    const p = geo.attributes.position;
    ranges.forEach(([start, n], i) => {
      const goal = active.has(i) ? 1 : 0;
      const next = first ? goal : fill[i] + Math.max(-dt / 5, Math.min(dt / 5, goal - fill[i]));
      if (next === fill[i] && !first) return;
      fill[i] = next;
      const cx = KUNDS[i].x, cy = -KUNDS[i].z;
      for (let v = start; v < start + n; v++) p.setXY(v, cx + (verts[v * 3] - cx) * next, cy + (verts[v * 3 + 1] - cy) * next);
      p.needsUpdate = true;
    });
    first = false;
  }
  // Fresnel water: one pass, depth-tinted from the terrain height texture.
  const waves = normals(1 / 220, 1 / 220);
  const water = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ normalMap: waves, normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.06, metalness: 0, ior: 1.33, envMapIntensity: 2.2, transparent: true, depthWrite: false }));
  water.material.onBeforeCompile = s => {
    s.uniforms.uH = { value: heights };
    s.vertexShader = 'varying vec2 vPond;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvPond = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = 'varying vec2 vPond;\n' + TERRAIN_GLSL + s.fragmentShader.replace('#include <map_fragment>',
      `float depth = ${WATER}.0 - terrain(vPond);
diffuseColor.rgb = mix(vec3(0.03, 0.2, 0.15), vec3(0.003, 0.028, 0.035), smoothstep(0.0, 18.0, depth));
diffuseColor.a = smoothstep(0.0, 4.0, depth) * mix(0.68, 0.94, smoothstep(0.0, 16.0, depth));`);
  };
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; scene.add(water);
  const drift = createAtmosphere(scene);
  createShafts(scene);
  const zones = KUNDS.map((k, i) => ({ type: 'water', get fill() { return fill[i]; }, x: k.x, z: k.z, level: WATER,
    contains: (x, z) => {
      const d = Math.hypot(x - k.x, z - k.z);
      return fill[i] > 0.6 && d < k.r * 1.5 && d < shore(k, Math.atan2(z - k.z, x - k.x)) * 1.1 && getTerrainHeight(x, z) < WATER;
    } }));
  // Grass and rubble: only nearby instances are submitted to the GPU.
  const maxDistance = 1600;
  const small = scene.children.filter(o => o.isInstancedMesh && ((o.geometry === chip && o.count === 1800) || (o.geometry === blade && o.count === 12000) || o.userData.cull))
    .map(mesh => { mesh.frustumCulled = false; return { mesh, all: mesh.instanceMatrix.array.slice(), tint: mesh.instanceColor?.array.slice(), far: mesh.userData.cull || maxDistance }; });
  let lastX = Infinity, lastZ = 0;
  function cull(x, z) {
    if (Math.hypot(x - lastX, z - lastZ) < 150) return;
    lastX = x; lastZ = z;
    for (const { mesh, all, tint, far } of small) {
      const out = mesh.instanceMatrix.array; let n = 0;
      for (let i = 0; i < all.length; i += 16) {
        const dx = all[i + 12] - x, dz = all[i + 14] - z;
        if (dx * dx + dz * dz > far * far) continue;
        for (let k = 0; k < 16; k++) out[n * 16 + k] = all[i + k];
        if (tint) for (let k = 0; k < 3; k++) mesh.instanceColor.array[n * 3 + k] = tint[i / 16 * 3 + k];
        n++;
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      if (tint) mesh.instanceColor.needsUpdate = true;
    }
  }
  return { cull, zones, colliders, populate, update(t, ground, scale) { waves.offset.set(t * 0.025, t * 0.015); drift(t, ground, scale); glowTime.value = t; } };
}
