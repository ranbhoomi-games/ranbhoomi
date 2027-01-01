import { THREE, CFG } from './config.js';
const { SIZE, SEG, TEX, HEIGHT, BASE } = CFG;

// Gradient noise; "p" wraps the x lattice so the wall texture has no seam.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return (s - Math.floor(s)) * Math.PI * 2; };
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
function noise(x, y, p = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const g = (i, j) => { const a = hash(p ? (ix + i) % p : ix + i, iy + j); return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); };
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

const ground = heightTexture((u, v) => {
  const hills = fbm(u * 6 + 3, v * 6 + 7, 5);
  const mountains = smooth(0.05, 0.35, fbm(u * 3 + 11, v * 3 + 2, 3));
  const trench = 1 - smooth(0.02, 0.11, Math.abs(fbm(u * 4 + 20, v * 4 + 5, 2)));
  const h = BASE + hills * 0.35 + ridge(u * 11, v * 11) * mountains * 0.35
    - trench * 0.16 + noise(u * 70, v * 70) * 0.012;
  const d = Math.hypot(u - 0.5, v - 0.5) * SIZE;
  return lerp(BASE, h, smooth(180, 480, d)); // flat spawn plain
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

// Colour by height so trenches, plains and peaks read at a glance.
function tint(data) {
  const cv = new OffscreenCanvas(TEX, TEX), ctx = cv.getContext('2d');
  const img = ctx.createImageData(TEX, TEX);
  const lo = new THREE.Color(0x2b1418), mid = new THREE.Color(0x7a4a32), hi = new THREE.Color(0xb59a86), c = new THREE.Color();
  for (let i = 0; i < data.length; i += 4) {
    const h = data[i] / 255, p = i / 4, grit = 0.9 + 0.2 * Math.abs(noise((p % TEX) * 0.35, Math.floor(p / TEX) * 0.35));
    if (h < BASE) c.copy(lo).lerp(mid, h / BASE); else c.copy(mid).lerp(hi, smooth(BASE, 0.75, h));
    c.multiplyScalar(grit).convertLinearToSRGB();
    img.data.set([c.r * 255, c.g * 255, c.b * 255, 255], i);
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function scatter(scene, geo, color, count, place) {
  const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide }), count);
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i++) { place(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  scene.add(m);
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function spot() {
  let x, z;
  do { x = (rnd() - 0.5) * 4200; z = (rnd() - 0.5) * 4200; } while (Math.hypot(x, z) < 220 || Math.hypot(x, z) > 2060);
  return [x, getTerrainHeight(x, z), z];
}

export function buildWorld(scene) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    map: tint(ground.data), displacementMap: ground.tex, displacementScale: HEIGHT,
    displacementBias: -BASE * HEIGHT, flatShading: true, roughness: 0.95
  }));
  floor.frustumCulled = false;
  scene.add(floor);

  const rock = heightTexture((u, v) => 0.15 + ridge(u * 8, v * 5, 8) * 0.65 + fbm(u * 32, v * 24, 3, 32) * 0.35);
  rock.tex.wrapS = THREE.RepeatWrapping; rock.tex.repeat.set(8, 1);
  const { WALL_R: R, WALL_H: WH, WALL_DISP: D } = CFG;
  const wg = new THREE.CylinderGeometry(R, R, WH, 256, 16, true);
  const p = wg.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > WH / 2 - 1) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    p.setY(i, p.getY(i) + Math.sin(a * 9) * 70 + Math.sin(a * 23) * 45); // broken skyline
  }
  const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({
    color: 0x80584c, displacementMap: rock.tex, displacementScale: D, displacementBias: -D,
    flatShading: true, side: THREE.BackSide, roughness: 1
  }));
  wall.position.y = WH / 2 - 130; wall.frustumCulled = false;
  scene.add(wall);

  scatter(scene, new THREE.DodecahedronGeometry(12), 0x6b5250, 900, o => {
    const [x, y, z] = spot(), s = 0.4 + rnd() * rnd() * 3;
    o.position.set(x, y, z); o.scale.set(s, s * (0.5 + rnd()), s); o.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
  });
  const trees = Array.from({ length: 260 }, () => [...spot(), 0.7 + rnd()]);
  scatter(scene, new THREE.CylinderGeometry(2, 5, 50, 5).translate(0, 22, 0), 0x2e1c18, 260, (o, i) => {
    const [x, y, z, s] = trees[i]; o.position.set(x, y, z); o.scale.setScalar(s);
  });
  scatter(scene, new THREE.ConeGeometry(20, 40, 6).translate(0, 58, 0), 0x6e2436, 260, (o, i) => {
    const [x, y, z, s] = trees[i]; o.position.set(x, y, z); o.scale.setScalar(s);
  });
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-6,0,0, -2,0,0, -5,11,2, -2,0,0, 2,0,0, 0,15,0, 2,0,0, 6,0,0, 6,10,-2, 0,0,-5, 0,0,-1, 1,12,-4], 3));
  blade.computeVertexNormals();
  scatter(scene, blade, 0x8c7a3e, 5000, o => {
    const [x, y, z] = spot(); o.position.set(x, y - 1, z); o.rotation.y = rnd() * 6; o.scale.setScalar(0.5 + rnd());
  });
}
