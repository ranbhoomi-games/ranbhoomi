import { THREE, CFG } from './config.js';
import { merge, mat } from './rathModel.js';
import { getTerrainHeight, createShadows } from './world.js';
export function createBots(scene) {
  const geo = merge([
    [new THREE.CylinderGeometry(6, 8, 22, 6).translate(0, 11, 0), 0x3f7f78],
    [new THREE.SphereGeometry(6, 8, 6).translate(0, 28, 0), 0xc98b62],
    [new THREE.BoxGeometry(2, 30, 2).translate(11, 18, 0), 0xd99a2c]
  ]);
  const mesh = new THREE.InstancedMesh(geo, mat, CFG.BOTS);
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  const o = new THREE.Object3D(), shadows = createShadows(scene, CFG.BOTS);
  const spawn = b => {
    const a = Math.random() * 6.28, r = 400 + Math.random() * 1500;
    return Object.assign(b, { x: Math.cos(a) * r, z: Math.sin(a) * r, a: Math.random() * 6.28 });
  };
  const list = Array.from({ length: CFG.BOTS }, () => spawn({}));
  return {
    list, spawn,
    update(dt) {
      list.forEach((b, i) => {
        b.a += (Math.random() - 0.5) * dt * 3;
        b.x += Math.sin(b.a) * 50 * dt; b.z += Math.cos(b.a) * 50 * dt;
        if (Math.hypot(b.x, b.z) > CFG.LIMIT) b.a = Math.atan2(-b.x, -b.z);
        o.position.set(b.x, getTerrainHeight(b.x, b.z), b.z); o.rotation.y = b.a; o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        shadows.set(i, b.x, b.z, 28);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
