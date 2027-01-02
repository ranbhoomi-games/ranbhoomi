import { THREE, CFG } from './config.js';
import { renderer, scene, camera, nextSky, followSky, createDust, renderFrame, toggleDof } from './graphicsEngine.js';
import { buildWorld, getTerrainHeight as ht } from './world.js';
import { createRath, createRathShadows, nextTheme, THEMES } from './rathModel.js';
import { createBots } from './bots.js';
import { createWeapons } from './weapons.js';
import { createChat } from './chat.js';
import { createUI } from './ui.js';

const $ = id => document.getElementById(id);
const world = buildWorld(scene);
renderer.info.autoReset = false;
const rath = createRath(); scene.add(rath.group);
const shadeRath = createRathShadows(scene), bots = createBots(scene), chat = createChat(), dust = createDust();
let kills = 0;
const weapons = createWeapons(scene, bots, world.colliders, () => chat.say(`Warrior struck down. Total: ${++kills}`), p => {
  for (let n = 0; n < 8; n++) dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 70, Math.random() * 60, (Math.random() - 0.5) * 70, 0.45, n < 5 ? 2 : 8, n < 5 ? 2 : 0);
});

// Lobby
let started = false, type = 0;
['Laghu (2-wheel light)', 'Chaturanga (4-wheel heavy)', 'Garuda Wing', 'Nandi Horn', 'Surya Mandal'].forEach((label, i) => {
  const card = document.createElement('button');
  card.textContent = label; card.className = i ? '' : 'on';
  card.onclick = () => { type = i; [...$('cards').children].forEach(c => c.className = c === card ? 'on' : ''); };
  $('cards').append(card);
});
$('lobby').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.id === 'name') $('enter').click(); });
$('enter').disabled = false;
$('enter').onclick = () => {
  chat.say('Royal colors: ' + nextTheme());
  rath.setType(type); x = z = yaw = speed = 0; hp = stamina = 100; paused = false;
  $('who').textContent = $('name').value.trim() || 'BABA YAGA';
  $('lobby').hidden = true; $('burger').hidden = false; document.activeElement.blur(); started = true;
};

// Input
const VIEWS = [
  { name: 'Warrior Eye', back: -4, up: 45, ahead: 200, look: 28 },
  { name: 'Ranbhoomi 3/4', back: 190, up: 120, ahead: 20, look: 15 },
  { name: 'Warrior Close', back: 80, up: 60, ahead: 40, look: 24 },
  { name: 'Akash Top-Down', back: 1, up: 800, ahead: 0, look: 0 }
];
let view = 1, astra = 0;
const keys = {};
const button = (id, fn) => $(id).onclick = () => { fn(); $(id).blur(); };
const switchSky = () => $('sky').textContent = nextSky() + ' (L)';
const switchDof = () => $('dof').textContent = `Depth of field ${toggleDof() ? 'on' : 'off'} (B)`;
button('sky', switchSky); button('dof', switchDof);
addEventListener('keydown', e => {
  if (!started || chat.typing()) return;
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyC') view = (view + 1) % VIEWS.length;
  if (e.code === 'KeyL') switchSky();
  if (e.code === 'KeyB') switchDof();
  if (e.code === 'KeyT') chat.say('Rath theme: ' + nextTheme((nextTheme.i + 1) % THEMES.length));
  if (e.code === 'Tab') [...$('astra').children].forEach((c, i, all) => c.className = i === (astra + 1) % all.length ? 'on' : ''), astra = (astra + 1) % 3;
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

let paused = false;
const ptr = createUI({ canvas: renderer.domElement, keys,
  onPause: on => paused = on,
  onQuit: () => { started = false; $('lobby').hidden = false; $('burger').hidden = true; },
  onAuto: on => chat.say('Auto-Fire ' + (on ? 'ON' : 'OFF')),
  onView: () => VIEWS[view = (view + 1) % VIEWS.length].name });
const ray = new THREE.Raycaster();
// 3D cursor aim: march the camera ray until it meets the terrain.
const target = new THREE.Vector3();
const reticle = new THREE.Mesh(new THREE.RingGeometry(7, 10, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffc53d, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
scene.add(reticle);
function aim3D() {
  ray.setFromCamera(ptr, camera);
  const { origin, direction } = ray.ray, under = t => { ray.ray.at(t, target); return target.y < ht(target.x, target.z); };
  let near = 0, far = 20;
  while (far < 3000 && !under(far)) { near = far; far += 20; }
  const found = far < 3000;
  if (found) {
    for (let i = 0; i < 6; i++) { const mid = (near + far) / 2; if (under(mid)) far = mid; else near = mid; }
    ray.ray.at(far, target);
  } else { // cursor on the sky: aim level, far ahead
    const flat = Math.hypot(direction.x, direction.z) || 1;
    target.set(origin.x + direction.x / flat * 900, y + 30, origin.z + direction.z / flat * 900);
  }
  reticle.visible = found && started && !paused;
  reticle.position.copy(target).y += 2;
}

// Collision: solids in a grid; the Rath is three circles (wheels, pole, horses).
const CELL = 200, grid = new Map();
for (const c of world.colliders) {
  const key = Math.floor(c.x / CELL) + ',' + Math.floor(c.z / CELL);
  (grid.get(key) || grid.set(key, []).get(key)).push(c);
}
const BODY = [[0, 20], [35, 12], [66, 17]];
let x = 0, z = 0, yaw = 0, speed = 0, bump = 0;
let liftS = 0, liftV = 0, steering = false, rollS = 0, rollV = 0, pitchS = 0, pitchV = 0, now = 0, sparkAt = 0;
function collide() {
  let worst = 0;
  for (const [off, r] of BODY) {
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    const gx = Math.floor((x + sx * off) / CELL), gz = Math.floor((z + sz * off) / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of grid.get((gx + i) + ',' + (gz + j)) || []) {
      const dx = x + sx * off - c.x, dz = z + sz * off - c.z, d = Math.hypot(dx, dz) || 0.01, over = r + c.r - d;
      if (over <= 0) continue;
      const nx = dx / d, nz = dz / d;
      if (!c.hard && c.r < 14) { // small rock: ride over it, tilted and nudged aside
        if (Math.abs(speed) < 20 || now - (c.hit || 0) < 0.6) continue;
        c.hit = now;
        const side = Math.sign((c.x - x) * sz - (c.z - z) * sx) || 1, f = Math.min(1, Math.abs(speed) / 240) * c.r / 12;
        rollV += side * 2.4 * f; pitchV += (off ? 1.2 : -1) * f; yaw -= side * 0.07 * f; liftV += c.r * 7 * f; bump = 2 * f;
        continue;
      }
      const into = -(sx * nx + sz * nz) * Math.sign(speed);
      x += nx * over; z += nz * over; worst = Math.max(worst, over);
      if (into > 0) { // glance off: rotate the heading onto the surface tangent
        let tx = -nz, tz = nx;
        if (tx * sx + tz * sz < 0) { tx = -tx; tz = -tz; }
        if (speed < 0) { tx = -tx; tz = -tz; }
        const ahead = speed < 0 ? -1 : 1, turn = Math.atan2(Math.sin(Math.atan2(tx * ahead, tz * ahead) - yaw), Math.cos(Math.atan2(tx * ahead, tz * ahead) - yaw));
        if (!steering) yaw += turn * 0.12 * Math.min(1, into + 0.3);
        escape = Math.sign(turn) || 1;
        if (Math.abs(speed) > 80) bump = 1.5 * into;
      }
      if (Math.abs(speed) > 60 && now > sparkAt) {
        sparkAt = now + 0.05;
        const cx = c.x + nx * c.r, cz = c.z + nz * c.r;
        for (let n = 0; n < 6; n++) dust.emit(cx, ht(cx, cz) + 12, cz, (Math.random() - 0.5) * 120 + nx * 40,
          30 + Math.random() * 60, (Math.random() - 0.5) * 120 + nz * 40, 0.4, n < 4 ? 1.8 : 9, n < 4 ? 2 : 0);
      }
    }
  }
  return worst;
}
let escape = 1;
function move(dx, dz, dyaw) {
  const px = x, pz = z, pyaw = yaw;
  x += dx; z += dz; yaw += dyaw;
  let left = collide();
  for (let i = 0; i < 3 && left > 0.5; i++) left = collide();
  if (left > 0.5) { x = px; z = pz; yaw = pyaw; speed *= 0.8; yaw += 0.03 * escape; } // wedged: pivot free
}

// Dust and spray
const EMITTERS = [[-9, 51], [9, 51], [-18, -6], [18, -6], [-9, 69], [9, 69]];
let owed = 0, emitter = 0;
function kickUp(dt, sx, sz, sprint) {
  const pace = Math.abs(speed);
  if (pace < 15) { owed = 0; return; }
  owed += dt * (sprint ? 320 : 30 + pace * 0.2);
  for (; owed >= 1; owed--) {
    const [lx, lz] = EMITTERS[emitter = (emitter + 1) % 6];
    const px = x + lx * sz + lz * sx, pz = z - lx * sx + lz * sz, j = Math.random() - 0.5;
    const wet = world.zones.find(q => q.contains(px, pz));
    if (wet) {
      const out = Math.sign(lx) * Math.random() * pace * 0.35;
      dust.emit(px, wet.level + 1, pz, sz * out, 35 + Math.random() * pace * 0.25, -sx * out, 0.8, 2 + Math.random() * 3, 1);
    } else {
      const back = -speed * (sprint ? 0.3 : 0.12), spread = (sprint ? 70 : 25) * j;
      dust.emit(px + j * 6, ht(px, pz) + 3, pz + j * 6, sx * back + sz * spread, 6 + Math.random() * (sprint ? 45 : 15),
        sz * back - sx * spread, sprint ? 1.5 : 0.8, (sprint ? 14 : 7) + Math.random() * 8, 0);
    }
  }
}

// Radar: north-up terrain and water, painted once.
const MAP = 512, base = new OffscreenCanvas(MAP, MAP), bctx = base.getContext('2d'), img = bctx.createImageData(MAP, MAP);
for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
  const wx = (0.5 - i / MAP) * CFG.SIZE, wz = (0.5 - j / MAP) * CFG.SIZE, h = ht(wx, wz);
  const v = Math.max(20, Math.min(190, 80 + h * 1.2));
  img.data.set([v * 0.85, v * 0.8, v * 0.75, 255], (j * MAP + i) * 4);
}
bctx.putImageData(img, 0, 0);
const radar = $('radar').getContext('2d');
function drawRadar() {
  const span = 4000 / CFG.SIZE * MAP;
  radar.clearRect(0, 0, 140, 140);
  radar.drawImage(base, (0.5 - x / CFG.SIZE) * MAP - span / 2, (0.5 - z / CFG.SIZE) * MAP - span / 2, span, span, 0, 0, 140, 140);
  const scale = 140 / 4000;
  radar.fillStyle = '#32b4b0';
  for (const q of world.zones) if (q.fill > 0.1) {
    radar.beginPath(); radar.arc(70 + (x - q.x) * scale, 70 + (z - q.z) * scale, 5 * q.fill, 0, 7); radar.fill();
  }
  radar.save(); radar.translate(70, 70); radar.rotate(-yaw);
  radar.fillStyle = '#ffd27a'; radar.beginPath(); radar.moveTo(0, -9); radar.lineTo(6, 7); radar.lineTo(-6, 7); radar.fill();
  radar.restore();
}

// Loop
const clock = new THREE.Clock(), look = new THREE.Vector3(), want = new THREE.Vector3();
let hp = 100, healed = 0, mist = 0, y = ht(0, 0), pitch = 0, roll = 0, stamina = 100, tired = false, drive = 0, frames = 0, since = 0;
renderer.setAnimationLoop(() => {
  const step = Math.min(clock.getDelta(), 0.05), dt = paused || !started ? 0 : step;
  now = clock.elapsedTime;
  world.populate((started ? 1 : 0) + bots.list.length, x, z, dt);
  // Damped suspension springs, in small steps for stability.
  rollV += (-130 * rollS - 9 * rollV) * dt; rollS += rollV * dt;
  pitchV += (-130 * pitchS - 9 * pitchV) * dt; pitchS += pitchV * dt;
  const down = (a, b) => (keys[a] || keys[b] ? 1 : 0);
  aim3D();
  const aim = Math.atan2(target.x - x, target.z - z), rel = Math.atan2(Math.sin(aim - yaw), Math.cos(aim - yaw));
  const gas = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
  let steer = down('KeyA', 'ArrowLeft') - down('KeyD', 'ArrowRight');
  steer *= ptr.sens;
  steering = steer !== 0;
  liftV += (-150 * liftS - 12 * liftV) * dt; liftS += liftV * dt;
  drive = gas > 0 ? drive + dt : 0;
  const sprint = !!keys.Space && gas > 0 && !tired;
  stamina = Math.max(0, Math.min(100, stamina + dt * (sprint ? -14 : 10)));
  if (!stamina) tired = true; else if (stamina > 25) tired = false;
  const goal = sprint ? CFG.SPRINT : gas > 0 ? (drive > 1.2 ? CFG.SPEED : 130) : gas * 90;
  speed += (goal - speed) * Math.min(1, dt * 2);
  const turn = steer * CFG.TURN * 0.85 * Math.max(-1, Math.min(1, speed / 110)) * dt;
  for (let i = 0; i < 3; i++) move(Math.sin(yaw) * speed * dt / 3, Math.cos(yaw) * speed * dt / 3, turn / 3);
  const r = Math.hypot(x, z);
  if (r > CFG.LIMIT) { x *= CFG.LIMIT / r; z *= CFG.LIMIT / r; speed *= 0.5; }

  const sx = Math.sin(yaw), sz = Math.cos(yaw);
  const rear = ht(x, z), front = ht(x + sx * 60, z + sz * 60);
  const side = ht(x + sz * 18, z - sx * 18) - ht(x - sz * 18, z + sx * 18);
  const k = 1 - Math.exp(-20 * dt);
  y += (rear - y) * k;
  pitch += (Math.atan2(front - rear, 60) - pitch) * k;
  roll += (Math.atan2(side, 36) - roll) * k;
  bump *= Math.exp(-8 * dt);
  rath.group.position.set(x, y + Math.max(0, liftS) + Math.abs(Math.sin(clock.elapsedTime * 30)) * bump, z);
  rath.group.rotation.set(-(pitch + pitchS), yaw, roll + rollS);
  shadeRath(x, z, yaw);
  rath.animate(speed, dt, clock.elapsedTime, rel);

  if (dt && (keys.KeyF || ptr.shot || ptr.auto) && weapons.fire(rath.bowPoint(), target)) ptr.shot = false;
  bots.update(dt); weapons.update(dt);

  rath.setFirstPerson(view === 0);
  const v = VIEWS[view];
  want.set(x - sx * v.back, y + v.up, z - sz * v.back);
  if (view === 1 || view === 2) want.y = Math.max(want.y, ht(want.x, want.z) + 20);
  camera.position.copy(want);
  camera.lookAt(look.set(x + sx * v.ahead, y + v.look, z + sz * v.ahead));
  followSky(rath.group.position);
  kickUp(dt, sx, sz, sprint);
  world.update(clock.elapsedTime, y, dust.update(clock.elapsedTime));
  world.cull(x, z);
  renderer.info.reset();
  const wet = world.zones.some(q => q.contains(x, z)) ? 1 : 0;
  const fire = wet ? 0 : Math.min(1, Math.max(0, (-ht(x, z) - 14) / 14));
  renderFrame(view, camera.position.distanceTo(rath.group.position), wet, fire, dt);

  // Sacred healing: +2 HP for every full second inside an active kund.
  healed = wet && started ? healed + dt : 0;
  if (healed >= 1) { healed -= 1; hp = Math.min(100, hp + 2); }
  if (wet) for (mist += dt * 30; mist >= 1; mist--) {
    const a = Math.random() * 6.283, d = 15 + Math.random() * 40, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    dust.emit(px, y + 12, pz, 0, 8 + Math.random() * 18, 0, 1.6, 3 + Math.random() * 3, Math.random() < 0.5 ? 3 : 4);
  }
  $('hp').style.width = hp + '%';
  $('hp').nextElementSibling.textContent = 'HP ' + hp;
  $('hp').parentElement.style.boxShadow = wet ? `0 0 ${10 + 5 * Math.sin(now * 6)}px #5fe0c0, inset 0 0 8px #ffd27a` : '';

  drawRadar();
  $('stam').style.width = stamina + '%';
  frames++; since += dt;
  if (since > 0.5) {
    $('gear').textContent = `Gear ${sprint ? '3, Sprint' : speed > 150 ? '2, Daud' : '1, Chaal'} | ${v.name}${ptr.auto ? ' | Auto-Fire ON' : ''}`;
    $('stat').textContent = `${Math.round(frames / since)} FPS | ${renderer.info.render.calls} draw calls`;
    frames = 0; since = 0;
  }
});
