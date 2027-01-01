import { THREE } from './config.js';
import { getTerrainHeight } from './world.js';
export function createWeapons(scene, bots, onHit) {
  const MAX = 40, o = new THREE.Object3D();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.2, 18), new THREE.MeshBasicMaterial({ color: 0xffd27a }), MAX);
  mesh.frustumCulled = false; scene.add(mesh);
  const arrows = Array.from({ length: MAX }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  let next = 0, cool = 0;
  return {
    fire(from, yaw) {
      if (cool > 0) return;
      cool = 0.3;
      const a = arrows[next++ % MAX];
      a.life = 3; a.p.copy(from).y += 28; a.v.set(Math.sin(yaw) * 900, 60, Math.cos(yaw) * 900);
    },
    update(dt) {
      cool -= dt;
      arrows.forEach((a, i) => {
        if (a.life > 0) {
          a.life -= dt; a.v.y -= 120 * dt; a.p.addScaledVector(a.v, dt);
          if (a.p.y < getTerrainHeight(a.p.x, a.p.z)) a.life = 0;
          for (const b of bots.list) if (a.life > 0 && Math.hypot(a.p.x - b.x, a.p.z - b.z) < 18 && Math.abs(a.p.y - getTerrainHeight(b.x, b.z) - 18) < 24) {
            a.life = 0; bots.spawn(b); onHit();
          }
        }
        o.position.copy(a.p); o.lookAt(a.p.x + a.v.x, a.p.y + a.v.y, a.p.z + a.v.z);
        o.scale.setScalar(a.life > 0 ? 1 : 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
