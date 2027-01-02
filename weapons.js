import { THREE, CFG } from './config.js';
import { getTerrainHeight as ht } from './world.js';
import { merge, mat } from './rathModel.js';

export function createWeapons(scene, bots, colliders, onHit, onImpact) {
  const MAX = 60, G = 120, SPEED = 900, CELL = 200, grid = new Map();
  for (const c of colliders) {
    const k = Math.floor(c.x / CELL) + ',' + Math.floor(c.z / CELL);
    (grid.get(k) || grid.set(k, []).get(k)).push(c);
  }
  // Arrow points along +z with its tip at the origin.
  const parts = [[new THREE.CylinderGeometry(.35, .35, 20, 6).rotateX(Math.PI / 2).translate(0, 0, -11), 0x8a5a2c],
    [new THREE.ConeGeometry(1.1, 4, 6).rotateX(Math.PI / 2).translate(0, 0, -1), 0x8b8f96]];
  for (let i = 0; i < 3; i++) parts.push([new THREE.BoxGeometry(.15, 2, 5).translate(0, 1.2, -18.5).rotateZ(i * 2.094), 0xd8402a]);
  const make = (geo, material) => {
    const m = new THREE.InstancedMesh(geo, material, MAX); m.frustumCulled = false; scene.add(m); return m;
  };
  const body = make(merge(parts), mat);
  const streak = make(new THREE.CylinderGeometry(.5, .02, 34, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, -38),
    new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: .25, depthWrite: false }));
  const arrows = Array.from({ length: MAX }, () => ({ life: 0, stuck: false, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const o = new THREE.Object3D(), end = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  let next = 0, cool = 0;

  // Earliest fraction of the step p->p+d inside an upright cylinder, or 2 for a miss.
  function entry(p, cx, cz, r, top) {
    const fx = p.x - cx, fz = p.z - cz, A = d.x * d.x + d.z * d.z, B = 2 * (fx * d.x + fz * d.z), C = fx * fx + fz * fz - r * r;
    let t = 0;
    if (C > 0) {
      const disc = B * B - 4 * A * C;
      if (disc < 0 || !A) return 2;
      t = (-B - Math.sqrt(disc)) / (2 * A);
      if (t < 0 || t > 1) return 2;
    }
    return p.y + d.y * t < top ? t : 2;
  }

  return {
    fire(from, target) {
      if (cool > 0) return false;
      cool = 0.3;
      const a = arrows[next++ % MAX], dx = target.x - from.x, dz = target.z - from.z;
      const dist = Math.max(40, Math.hypot(dx, dz)), T = Math.min(dist, 2400) / SPEED;
      a.life = 4; a.stuck = false; a.p.copy(from);
      a.v.set(dx / dist * SPEED, (target.y - from.y) / (dist / SPEED) + G * T / 2, dz / dist * SPEED);
      return true;
    },
    update(dt) {
      cool -= dt;
      arrows.forEach((a, i) => {
        if (a.life > 0) a.life -= dt;
        if (a.life > 0 && !a.stuck && dt) {
          a.v.y -= G * dt; d.copy(a.v).multiplyScalar(dt);
          let t = 2, bot = null;
          const gx = Math.floor((a.p.x + d.x / 2) / CELL), gz = Math.floor((a.p.z + d.z / 2) / CELL);
          for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) for (const c of grid.get((gx + x) + ',' + (gz + z)) || []) {
            // Colliders carry no height, so it is estimated from the radius.
            const top = ht(c.x, c.z) + (c.hard ? Math.max(100, c.r * 10) : c.r * 1.4);
            t = Math.min(t, entry(a.p, c.x, c.z, c.r, top));
          }
          for (const b of bots.list) {
            const u = entry(a.p, b.x, b.z, 10, ht(b.x, b.z) + 40);
            if (u < t) { t = u; bot = b; }
          }
          for (let s = 1; s <= 5; s++) {
            q.copy(a.p).addScaledVector(d, s / 5);
            if (q.y <= ht(q.x, q.z) || Math.hypot(q.x, q.z) > CFG.WALL_R - 100) { if (s / 5 < t) { t = s / 5; bot = null; } break; }
          }
          if (t <= 1) {
            a.p.addScaledVector(d, t);
            if (bot) { a.life = 0; bots.spawn(bot); onHit(); }
            else { a.stuck = true; a.life = 8; onImpact(a.p); }
          } else a.p.add(d);
        }
        o.position.copy(a.p); o.lookAt(end.copy(a.p).add(a.v));
        o.scale.setScalar(a.life > 0 ? 1 : 0); o.updateMatrix(); body.setMatrixAt(i, o.matrix);
        if (a.stuck) { o.scale.setScalar(0); o.updateMatrix(); }
        streak.setMatrixAt(i, o.matrix);
      });
      body.instanceMatrix.needsUpdate = streak.instanceMatrix.needsUpdate = true;
    }
  };
}
