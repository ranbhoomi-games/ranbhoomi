import { THREE, CFG } from './config.js';
import { renderer, scene, camera, nextSky, followSky, createDust, renderFrame, toggleDof } from './graphicsEngine.js';
import { buildWorld, getTerrainHeight as ht } from './world.js';
import { createRath, createRathShadows, nextTheme } from './rathModel.js';
import { createBots } from './bots.js';
import { createWeapons } from './weapons.js';
import { createChat } from './chat.js';

const world = buildWorld(scene);
renderer.info.autoReset = false; // count shadow and reflection passes too
const rath = createRath(); scene.add(rath.group);
rath.group.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial) o.castShadow = o.receiveShadow = true; });
const shadeRath = createRathShadows(scene);
const bots = createBots(scene), chat = createChat();
let kills = 0;
const weapons = createWeapons(scene, bots, () => chat.say(`Warrior struck down. Total: ${++kills}`));

const VIEWS = [
  { name: 'Warrior Eye', back: -5, up: 36, ahead: 200, look: 28 },
  { name: 'Ranbhoomi 3/4', back: 190, up: 120, ahead: 20, look: 15 },
  { name: 'Warrior Close', back: 80, up: 60, ahead: 40, look: 24 },
  { name: 'Akash Top-Down', back: 1, up: 800, ahead: 0, look: 0 }
];
let view = 1, yaw = 0, speed = 0, x = 0, z = 0, y = ht(0, 0), pitch = 0, roll = 0, frames = 0, since = 0;
const keys = {};
const dust = createDust();
const dofButton = document.getElementById('dof');
const switchDof = () => { dofButton.textContent = `Depth of field ${toggleDof() ? 'on' : 'off'} (B)`; dofButton.blur(); };
dofButton.addEventListener('click', switchDof);
// Rath-local emitters: four hoof pairs and the two wheels.
const EMITTERS = [[-9, 51], [9, 51], [-18, -6], [18, -6], [-9, 69], [9, 69]];
let owed = 0, emitter = 0;
function kickUp(dt, sx, sz, sprint) {
  const pace = Math.abs(speed);
  if (pace < 15) { owed = 0; return; }
  owed += dt * (sprint ? 320 : 30 + pace * 0.2);
  for (; owed >= 1; owed--) {
    const e = EMITTERS[emitter = (emitter + 1) % EMITTERS.length], lx = e[0], lz = e[1];
    const px = x + lx * sz + lz * sx, pz = z - lx * sx + lz * sz;
    const jitter = Math.random() - 0.5, side = Math.sign(lx) * Math.random();
    let wet = null;
    for (let i = 0; i < world.zones.length && !wet; i++) if (world.zones[i].contains(px, pz)) wet = world.zones[i];
    if (wet) {
      const out = side * pace * 0.35;
      dust.emit(px, wet.level + 1, pz, sz * out - sx * speed * 0.1, 35 + Math.random() * pace * 0.25, -sx * out - sz * speed * 0.1,
        0.8, 2 + Math.random() * 3, 1);
    } else {
      const back = -speed * (sprint ? 0.3 : 0.12), spread = (sprint ? 70 : 25) * jitter;
      dust.emit(px + jitter * 6, ht(px, pz) + 3, pz + jitter * 6, sx * back + sz * spread, 6 + Math.random() * (sprint ? 45 : 15),
        sz * back - sx * spread, sprint ? 1.5 : 0.8, (sprint ? 14 : 7) + Math.random() * 8, 0);
    }
  }
}
const skyButton = document.getElementById('sky');
const switchSky = () => { skyButton.textContent = nextSky() + ' (L)'; skyButton.blur(); };
skyButton.addEventListener('click', switchSky);
addEventListener('keydown', e => {
  if (chat.typing()) return;
  keys[e.code] = true;
  if (e.code === 'KeyC' && !e.repeat) view = (view + 1) % VIEWS.length;
  if (e.code === 'KeyL' && !e.repeat) switchSky();
  if (e.code === 'KeyT' && !e.repeat) chat.say('Rath theme: ' + nextTheme());
  if (e.code === 'KeyB' && !e.repeat) switchDof();
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const clock = new THREE.Clock(), look = new THREE.Vector3(), want = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const down = (a, b) => (keys[a] || keys[b] ? 1 : 0);
  const gas = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
  const steer = down('KeyA', 'ArrowLeft') - down('KeyD', 'ArrowRight');
  const sprint = keys.Space && gas > 0;
  speed += (gas * (sprint ? CFG.SPRINT : CFG.SPEED) - speed) * Math.min(1, dt * 2.5);
  yaw += steer * CFG.TURN * dt;
  const sx = Math.sin(yaw), sz = Math.cos(yaw);
  x += sx * speed * dt; z += sz * speed * dt;
  const r = Math.hypot(x, z);
  if (r > CFG.LIMIT) { x *= CFG.LIMIT / r; z *= CFG.LIMIT / r; speed *= 0.5; }

  // Wheels sit at the origin, horses 60 units ahead: pitch joins both ground points.
  const rear = ht(x, z), front = ht(x + sx * 60, z + sz * 60);
  const side = ht(x + sz * 18, z - sx * 18) - ht(x - sz * 18, z + sx * 18);
  const k = 1 - Math.exp(-20 * dt);
  y += (rear - y) * k;
  pitch += (Math.atan2(front - rear, 60) - pitch) * k;
  roll += (Math.atan2(side, 36) - roll) * k;
  rath.group.position.set(x, y, z);
  rath.group.rotation.set(-pitch, yaw, roll);
  shadeRath(x, z, yaw);
  rath.wheels.forEach(w => w.rotation.x += speed * dt / 13);
  rath.horses.position.y = Math.abs(Math.sin(clock.elapsedTime * 10)) * Math.min(2, Math.abs(speed) / 80);

  if (keys.KeyF) weapons.fire(rath.group.position, yaw);
  bots.update(dt); weapons.update(dt);

  const v = VIEWS[view];
  want.set(x - sx * v.back, y + v.up, z - sz * v.back);
  if (view === 1 || view === 2) want.y = Math.max(want.y, ht(want.x, want.z) + 20);
  camera.position.copy(want);
  camera.lookAt(look.set(x + sx * v.ahead, y + v.look, z + sz * v.ahead));
  followSky(rath.group.position);
  kickUp(dt, sx, sz, sprint);
  world.update(clock.elapsedTime, y, dust.update(clock.elapsedTime));
  renderer.info.reset();
  const wet = world.zones.some(q => q.contains(x, z)) ? 1 : 0;
  const fire = wet ? 0 : Math.min(1, Math.max(0, (-ht(x, z) - 14) / 14));
  renderFrame(view, camera.position.distanceTo(rath.group.position), wet, fire, dt);

  frames++; since += dt;
  if (since > 0.5) {
    document.getElementById('stat').textContent = `${v.name} | ${Math.round(frames / since)} FPS | ${renderer.info.render.calls} draw calls`;
    frames = 0; since = 0;
  }
});
