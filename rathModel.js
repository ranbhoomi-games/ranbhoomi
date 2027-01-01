import { THREE } from './config.js';
import { createShadows } from './world.js';
// colour: [roughness, metalness]
const FINISH = {
  [0x8a4b20]: [0.75, 0], [0x5a3418]: [0.75, 0], // teak
  [0xd99a2b]: [0.22, 0.6], [0xb87333]: [0.22, 0.6], // gold and bronze
  [0xb3202a]: [0.22, 0.45], [0x3f7f78]: [0.22, 0.45] // armour
};
// Merges coloured parts into one geometry so each model part costs one draw call.
export function merge(parts) {
  const pos = [], col = [], pbr = [], c = new THREE.Color();
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    c.set(color);
    for (const v of g.attributes.position.array) pos.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) { col.push(c.r, c.g, c.b); pbr.push(...(FINISH[color] || [0.85, 0])); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('pbr', new THREE.Float32BufferAttribute(pbr, 2));
  out.computeVertexNormals();
  return out;
}
export const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true });
// Per-vertex roughness and metalness keep each model at one draw call.
mat.onBeforeCompile = s => {
  s.vertexShader = 'attribute vec2 pbr; varying vec2 vPbr; varying vec3 vLocal;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr; vLocal = position;');
  s.fragmentShader = 'varying vec2 vPbr; varying vec3 vLocal;\n' + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
if (abs(vPbr.x - 0.75) < 0.01) diffuseColor.rgb *= 0.82 + 0.18 * sin(vLocal.x * 2.5 + sin(vLocal.z * 0.35) * 3.0 + vLocal.y * 1.7);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;');
};
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export function createRath() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  group.add(new THREE.Mesh(merge([
    [box(28, 4, 30, 0, 13, 0), 0x8a4b20], [box(30, 12, 3, 0, 21, 14), 0xd99a2b],
    [box(3, 10, 26, -14, 20, 0), 0xd99a2b], [box(3, 10, 26, 14, 20, 0), 0xd99a2b],
    [box(3, 3, 52, 0, 13, 40), 0x5a3418],
    [box(8, 14, 5, 0, 24, -2), 0xb3202a], [new THREE.SphereGeometry(4, 8, 6).translate(0, 35, -2), 0xc98b62],
    [box(1.5, 44, 1.5, -11, 37, -13), 0x5a3418], [box(1, 10, 18, -11, 54, -22), 0xe0521f]
  ]), mat));
  const wheelGeo = merge([
    [new THREE.TorusGeometry(11, 2, 6, 16).rotateY(Math.PI / 2), 0xb87333],
    [box(2, 22, 2, 0, 0, 0), 0xd99a2b], [box(2, 2, 22, 0, 0, 0), 0xd99a2b]
  ]);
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
