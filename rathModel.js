import { THREE } from './config.js';
import { createShadows, glowMaterial } from './world.js';

export const THEMES = [
  ['Surya Gold-Red', 0x8a1418, 0xd99a2b], ['Neelkanth Blue-Silver', 0x0e2a78, 0xc9ced6],
  ['Agni Black-Orange', 0x100c0c, 0xe8701a], ['Vayu White-Cyan', 0xe8e4da, 0x35c4d4],
  ['Vana Emerald-Bronze', 0x0b5136, 0xb87333]
];
// colour: [roughness, metalness, clearcoat, clearcoatRoughness, tag]; tag 1 paint, 2 trim, 3 wood
const METAL = [0.22, 0.88, 0.65, 0.15];
const PAINT = 0x8a1418, TRIM = 0xd99a2b, WOOD = 0x5a3418, RIM = 0xb87333, KAVACH = 0xc8a060;
const FINISH = {
  [PAINT]: [0.35, 0.1, 0.9, 0.12, 1], [TRIM]: [...METAL, 2], [WOOD]: [0.75, 0, 0, 0, 3],
  [RIM]: [...METAL, 0], [KAVACH]: [...METAL, 0], [0x3f7f78]: [...METAL, 0], [0xd99a2c]: [...METAL, 0]
};

// Merges coloured parts into one geometry so each model part costs one draw call.
export function merge(parts) {
  const pos = [], col = [], pbr = [], tag = [], c = new THREE.Color();
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, f = FINISH[color] || [0.85, 0, 0, 0, 0];
    c.set(color);
    for (const v of g.attributes.position.array) pos.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) { col.push(c.r, c.g, c.b); pbr.push(f[0], f[1], f[2], f[3]); tag.push(f[4]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('pbr', new THREE.Float32BufferAttribute(pbr, 4));
  out.setAttribute('tag', new THREE.Float32BufferAttribute(tag, 1));
  out.computeVertexNormals();
  return out;
}

const theme = { uPaint: { value: new THREE.Color(PAINT) }, uTrim: { value: new THREE.Color(TRIM) } };
let themeIndex = 0;
export function nextTheme() {
  const [name, paint, trim] = THEMES[themeIndex = (themeIndex + 1) % THEMES.length];
  theme.uPaint.value.set(paint); theme.uTrim.value.set(trim);
  return name;
}

// One physical material; finish varies per vertex, so there are no extra draw calls.
export const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true,
  clearcoat: 0.9, clearcoatRoughness: 0.12, ior: 1.52 });
mat.onBeforeCompile = s => {
  Object.assign(s.uniforms, theme);
  s.vertexShader = 'attribute vec4 pbr; attribute float tag; varying vec4 vPbr; varying float vTag; varying vec3 vLocal;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr; vTag = tag; vLocal = position;');
  s.fragmentShader = 'uniform vec3 uPaint, uTrim; varying vec4 vPbr; varying float vTag; varying vec3 vLocal;\n' + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
float grain = sin(vLocal.x * 2.5 + sin(vLocal.z * 0.35) * 3.0 + vLocal.y * 1.7);
if (vTag > 2.5) diffuseColor.rgb *= 0.82 + 0.18 * grain;
else if (vTag > 1.5) diffuseColor.rgb = uTrim;
else if (vTag > 0.5) {
  float lattice = max(abs(sin((vLocal.z + vLocal.x + vLocal.y) * 0.55)), abs(sin((vLocal.z + vLocal.x - vLocal.y) * 0.55)));
  diffuseColor.rgb = mix(uPaint * (0.9 + 0.1 * grain), uTrim, 0.4 * smoothstep(0.975, 0.995, lattice));
}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.clearcoat = vPbr.z;
material.clearcoatRoughness = max(vPbr.w, 0.0525);`);
};
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export function createRath() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const body = [
    [box(28, 4, 30, 0, 13, 0), PAINT], [box(30, 12, 3, 0, 21, 14), PAINT], [box(3, 3, 52, 0, 13, 40), WOOD],
    [new THREE.CylinderGeometry(9, 9, 2, 16).rotateX(Math.PI / 2).translate(0, 23, 16.5), TRIM],
    [new THREE.SphereGeometry(3, 10, 8).translate(0, 23, 17.5), RIM],
    [box(8, 14, 5, 0, 24, -2), KAVACH], [box(13, 3, 7, 0, 30, -2), KAVACH],
    [new THREE.SphereGeometry(4, 10, 8).translate(0, 35, -2), 0xc98b62],
    [new THREE.SphereGeometry(4.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 35.8, -2), KAVACH],
    [new THREE.ConeGeometry(1.4, 6, 8).translate(0, 43, -2), TRIM],
    [box(1.5, 44, 1.5, -11, 37, -13), WOOD], [box(1, 10, 18, -11, 54, -22), 0xe0521f]
  ];
  for (const x of [-14, 14]) body.push([box(3, 10, 26, x, 20, 0), PAINT], [box(3.6, 1.6, 27, x, 25.6, 0), TRIM], [box(3.6, 1.2, 27, x, 15.6, 0), TRIM]);
  for (const x of [-14, 14]) body.push([box(2, 6, 2, x, 22, 15), TRIM], [new THREE.CylinderGeometry(2.2, 1.3, 2, 8).translate(x, 26, 15), RIM]);
  group.add(new THREE.Mesh(merge(body), mat));
  group.add(createTorchGlow());
  const spokes = [[new THREE.TorusGeometry(11, 2, 8, 24).rotateY(Math.PI / 2), RIM],
    [new THREE.CylinderGeometry(3, 3, 5, 10).rotateZ(Math.PI / 2), TRIM]];
  for (let k = 0; k < 6; k++) spokes.push([box(1.4, 21, 1.4, 0, 0, 0).rotateX(k * Math.PI / 6), TRIM]); // 12 spokes
  const wheelGeo = merge(spokes);
  const wheels = [-18, 18].map(x => { const w = new THREE.Mesh(wheelGeo, mat); w.position.set(x, 13, 0); group.add(w); return w; });
  const parts = [];
  for (const x of [-9, 9]) {
    parts.push([box(8, 10, 24, x, 18, 60), 0xe8dcc8], [box(5, 14, 6, x, 27, 72), 0xe8dcc8], [box(5, 6, 11, x, 33, 77), 0xcbb99c]);
    for (const dx of [-2.5, 2.5]) for (const z of [51, 69]) parts.push([box(2, 13, 2, x + dx, 6.5, z), 0x6d5a48]);
  }
  const horses = new THREE.Mesh(merge(parts), mat);
  group.add(horses);
  return { group, wheels, horses };
}

// [local x, local z, width, length]: two layers under body, wheels and horses, one per hoof.
const SPOTS = [[0, 2, 58, 66], [0, 0, 32, 36]];
for (const x of [-18, 18]) SPOTS.push([x, 0, 16, 34], [x, 0, 7, 18]);
for (const x of [-9, 9]) {
  SPOTS.push([x, 62, 22, 42], [x, 60, 11, 26]);
  for (const dx of [-2.5, 2.5]) for (const z of [51, 69]) SPOTS.push([x + dx, z, 7, 9]);
}
export function createRathShadows(scene) {
  const shadows = createShadows(scene, SPOTS.length);
  return (x, z, yaw) => {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    SPOTS.forEach(([lx, lz, w, l], i) => shadows.set(i, x + lx * c + lz * s, z - lx * s + lz * c, w, l, yaw));
  };
}

// Two flames and two forward mist cones merged into a single draw call.
function createTorchGlow() {
  const data = { position: [], normal: [], uv: [], flame: [] };
  const add = (geo, isFlame) => {
    const g = geo.toNonIndexed();
    for (const k of ['position', 'normal', 'uv']) for (const v of g.attributes[k].array) data[k].push(v);
    for (let i = 0; i < g.attributes.position.count; i++) data.flame.push(isFlame);
  };
  for (const x of [-14, 14]) {
    add(new THREE.ConeGeometry(1.7, 5.85, 10, 1, true).translate(x, 30, 15), 1);
    add(new THREE.ConeGeometry(19.5, 110, 24, 1, true).translate(0, -55, 0).rotateX(-Math.PI / 2).rotateX(0.12).translate(x, 27, 16), 0);
  }
  const geo = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['flame', 1]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(data[k], n));
  return new THREE.Mesh(geo, glowMaterial(new THREE.Color(0xff7a20), 0.28, 1));
}

// Extra parts for the five lobby structures.
export function addStructure(rath, type) {
  const p = [];
  if (type === 1) for (const w of rath.wheels.slice()) { const c = w.clone(); c.position.z = -24; rath.group.add(c); rath.wheels.push(c); }
  for (const s of [-1, 1]) {
    if (type === 1) p.push([box(22, 4, 16, s * 6, 13, -22), WOOD]);
    if (type === 2) for (let i = 0; i < 3; i++) p.push([box(22 - i * 4, 1.5, 7, s * (24 - i * 2), 24 + i * 6, -6 - i * 6).rotateZ(s * 0.12), TRIM]);
    if (type === 3) p.push([new THREE.ConeGeometry(3, 20, 8).rotateX(1.1).translate(s * 10, 27, 24), RIM]);
  }
  if (type === 4) {
    p.push([new THREE.TorusGeometry(13, 2, 8, 24).translate(0, 40, -18), TRIM]);
    for (let i = 0; i < 6; i++) p.push([box(1, 32, 1, 0, 0, 0).rotateZ(i * Math.PI / 6).translate(0, 40, -18), TRIM]);
  }
  if (p.length) rath.group.add(new THREE.Mesh(merge(p), mat));
}
