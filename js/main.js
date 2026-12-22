// RANBHOOMI: 7 Lokas — js/main.js
// rathModel.js and world.js must import this exact Three.js URL.
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { createRathMesh } from './rathModel.js';
import { createRanbhoomiWorld, updateCameraPOV } from './world.js';

/* ───────────── Config ───────────── */
const CONFIG = {
  half: 2000,                 // 4000 x 4000 arena centred on origin
  rathRadius: 16,
  trot: 90,                   // units/s
  sprint: 180,
  reverse: 30,
  accel: 55,
  brake: 110,
  drag: 40,
  turnRate: 1.5,              // rad/s at full trot
  steerResponse: 5,
  stamina: { max: 100, drain: 26, regen: 16, recover: 25 },
  heal: 4,                    // HP/s inside a kund
  radarRange: 600
};

// Index matches data-rath="0".."4"
const RATH_STATS = [
  { speed: 1.15, accel: 1.25, turn: 1.20 }, // 2-Wheel Light
  { speed: 0.85, accel: 0.70, turn: 0.75 }, // 4-Wheel Heavy
  { speed: 1.08, accel: 1.05, turn: 1.05 }, // Garuda Wing
  { speed: 0.95, accel: 0.90, turn: 0.90 }, // Nandi Horn
  { speed: 1.00, accel: 1.00, turn: 1.00 }  // Surya Mandal
];

const THEMES = [
  { name: 'Surya Gold-Red',      primary: 0xd4a017, secondary: 0x9b111e, accent: 0xffd966 },
  { name: 'Neelkanth Blue-Silver', primary: 0x123c7c, secondary: 0xc0c6cf, accent: 0x3f7fd1 },
  { name: 'Agni Black-Orange',   primary: 0x161212, secondary: 0xe85d04, accent: 0xffa200 },
  { name: 'Vayu White-Cyan',     primary: 0xf2efe6, secondary: 0x19b5c9, accent: 0x9ff3ff },
  { name: 'Vana Emerald-Bronze', primary: 0x0f6b45, secondary: 0x8c6239, accent: 0xc9a066 }
];

/* ───────────── DOM ───────────── */
const $ = (sel) => document.querySelector(sel);
const canvas = $('#game-canvas');
const lobby = $('#lobby-overlay');
const hud = $('#battle-hud');
const hpFill = $('#hp-fill');
const staminaFill = $('#stamina-fill');
const gearLabel = $('#gear-label') || $('#gear');
const povBtn = $('#pov-btn');
const enterBtn = $('#enter-btn');
const minimap = $('#minimap');
const radar = minimap.getContext('2d');

/* ───────────── Renderer / Scene ───────────── */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 8000);
camera.position.set(0, 180, -260);
camera.lookAt(0, 0, 0);

const worldData = createRanbhoomiWorld(scene) || {};
const colliders = worldData.colliders || [];
const zones = worldData.zones || [];

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

/* ───────────── State ───────────── */
const player = {
  mesh: null, stats: RATH_STATS[0],
  heading: 0, speed: 0, steer: 0,
  hp: 100, stamina: CONFIG.stamina.max,
  exhausted: false, sprinting: false, hidden: false
};
let selectedRath = 0;
let povMode = 1;
let stealthMaterials = [];

/* ───────────── Lobby ───────────── */
const cards = document.querySelectorAll('.rath-card');
cards.forEach((card) => {
  if (card.classList.contains('selected')) selectedRath = Number(card.dataset.rath);
  card.addEventListener('click', () => {
    selectedRath = Number(card.dataset.rath);
    cards.forEach((c) => c.classList.toggle('selected', c === card));
  });
});

enterBtn.addEventListener('click', (e) => {
  e.preventDefault();
  if (player.mesh) return;

  const input = $('#warrior-name') || lobby.querySelector('input');
  const name = input?.value.trim() || 'BABA YAGA';
  const theme = THEMES[Math.floor(Math.random() * THEMES.length)];

  player.stats = RATH_STATS[selectedRath] || RATH_STATS[0];
  player.mesh = createRathMesh(selectedRath, theme);
  scene.add(player.mesh);
  stealthMaterials = collectStealthMaterials(player.mesh);

  lobby.style.display = 'none';
  hud.classList.remove('hidden');
  hud.style.display = '';
  if (getComputedStyle(hud).display === 'none') hud.style.display = 'block';

  let nameEl = $('#hud-name');
  if (!nameEl) {
    nameEl = hud.appendChild(document.createElement('div'));
    nameEl.id = 'hud-name';
  }
  nameEl.textContent = name;
  enterBtn.blur();
});

// Clones Chhatra/Dhwaja materials so fading them leaves the rest of the Rath solid.
function collectStealthMaterials(root) {
  const found = [];
  const pattern = /chhatra|dhwaj|flag|canopy/i;
  root.traverse((part) => {
    if (!pattern.test(`${part.name} ${part.userData.part || ''}`)) return;
    part.traverse((o) => {
      if (!o.isMesh) return;
      const clones = [].concat(o.material).map((m) => m.clone());
      o.material = Array.isArray(o.material) ? clones : clones[0];
      clones.forEach((m) => {
        m.transparent = true;
        found.push({ material: m, opacity: m.opacity });
      });
    });
  });
  return found;
}

/* ───────────── Input ───────────── */
const keys = new Set();
const pointer = { id: null, ndc: new THREE.Vector2(), sprint: false, lastTap: 0 };

window.addEventListener('keydown', (e) => {
  if (!player.mesh || e.target.matches('input, textarea')) return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyC' && !e.repeat) cyclePOV();
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); releasePointer(); });

function setPointer(e) {
  pointer.ndc.set(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1
  );
}
function releasePointer() {
  pointer.id = null;
  pointer.sprint = false;
}

canvas.style.touchAction = 'none';
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || pointer.id !== null || !player.mesh) return;
  pointer.id = e.pointerId;
  if (e.pointerType === 'touch') {
    const now = performance.now();
    pointer.sprint = now - pointer.lastTap < 320;
    pointer.lastTap = now;
  }
  setPointer(e);
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => { if (e.pointerId === pointer.id) setPointer(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) =>
  canvas.addEventListener(type, (e) => { if (e.pointerId === pointer.id) releasePointer(); })
);

povBtn.addEventListener('click', () => { cyclePOV(); povBtn.blur(); });
function cyclePOV() { povMode = (povMode + 1) % 3; }

const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();

const axis = (positive, negative) =>
  (positive.some((k) => keys.has(k)) ? 1 : 0) - (negative.some((k) => keys.has(k)) ? 1 : 0);

// Heading 0 faces +Z; positive steer turns left.
function readInput() {
  let throttle = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
  let steer = axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);

  if (pointer.id !== null) {
    raycaster.setFromCamera(pointer.ndc, camera);
    // A ray above the horizon misses the ground, so aim far along it instead.
    if (!raycaster.ray.intersectPlane(ground, hit)) raycaster.ray.at(1000, hit);
    const dx = hit.x - player.mesh.position.x;
    const dz = hit.z - player.mesh.position.z;
    if (Math.hypot(dx, dz) > CONFIG.rathRadius * 2) {
      const diff = Math.atan2(dx, dz) - player.heading;
      const angle = Math.atan2(Math.sin(diff), Math.cos(diff));
      steer = THREE.MathUtils.clamp(angle * 1.8, -1, 1);
      throttle = 1;
    }
  }
  const sprint = keys.has('Space') || pointer.sprint;
  if (sprint && throttle === 0) throttle = 1;
  return { throttle, steer, sprint };
}

/* ───────────── Movement ───────────── */
function updateMovement(dt) {
  const { throttle, steer, sprint } = readInput();
  const s = CONFIG.stamina;

  player.sprinting = sprint && throttle > 0 && !player.exhausted && player.stamina > 0;
  player.stamina = THREE.MathUtils.clamp(
    player.stamina + (player.sprinting ? -s.drain : s.regen) * dt, 0, s.max
  );
  if (player.stamina === 0) player.exhausted = true;
  if (player.stamina >= s.recover) player.exhausted = false;

  let target = 0;
  if (throttle > 0) target = (player.sprinting ? CONFIG.sprint : CONFIG.trot) * player.stats.speed;
  else if (throttle < 0) target = -CONFIG.reverse;
  else if (steer !== 0) target = CONFIG.trot * 0.3; // horses walk an arc, never pivot

  let rate = CONFIG.accel * player.stats.accel;
  if (throttle === 0 && steer === 0) rate = CONFIG.drag;
  else if (throttle < 0 && player.speed > 0) rate = CONFIG.brake;
  else if (Math.abs(target) < Math.abs(player.speed)) rate = CONFIG.drag;
  player.speed += THREE.MathUtils.clamp(target - player.speed, -rate * dt, rate * dt);

  player.steer = THREE.MathUtils.damp(player.steer, steer, CONFIG.steerResponse, dt);

  // Turning scales with speed; the arc widens at a gallop.
  const ratio = player.speed / CONFIG.trot;
  const grip = THREE.MathUtils.clamp(ratio * 2.2, -1, 1) / Math.max(1, Math.abs(ratio) * 0.8);
  player.heading += player.steer * CONFIG.turnRate * player.stats.turn * grip * dt;

  const pos = player.mesh.position;
  pos.x += Math.sin(player.heading) * player.speed * dt;
  pos.z += Math.cos(player.heading) * player.speed * dt;

  resolveCollisions(pos, dt);
  player.mesh.rotation.y = player.heading;
}

const centreOf = (o) => o.position || o;
const radiusOf = (o) => o.radius ?? o.r ?? 20;

function resolveCollisions(pos, dt) {
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      const p = centreOf(c);
      const min = radiusOf(c) + CONFIG.rathRadius;
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= min * min) continue;
      const dist = Math.sqrt(distSq) || 0.001;
      slide(dx / dist, dz / dist, dt);
      pos.x = p.x + (dx / dist) * min;
      pos.z = p.z + (dz / dist) * min;
    }
  }

  const limit = CONFIG.half - CONFIG.rathRadius;
  if (Math.abs(pos.x) > limit) {
    slide(-Math.sign(pos.x), 0, dt);
    pos.x = Math.sign(pos.x) * limit;
  }
  if (Math.abs(pos.z) > limit) {
    slide(0, -Math.sign(pos.z), dt);
    pos.z = Math.sign(pos.z) * limit;
  }
}

// (nx, nz) points away from the obstacle: ease the heading onto the tangent.
function slide(nx, nz, dt) {
  const dir = Math.sign(player.speed) || 1;
  const fx = Math.sin(player.heading) * dir;
  const fz = Math.cos(player.heading) * dir;
  const into = -(fx * nx + fz * nz);
  if (into <= 0) return;
  const side = (-fx * nz + fz * nx) >= 0 ? 1 : -1;
  const tangent = Math.atan2(-nz * side * dir, nx * side * dir);
  const diff = Math.atan2(Math.sin(tangent - player.heading), Math.cos(tangent - player.heading));
  player.heading += diff * Math.min(1, 4 * dt);
  player.speed *= 1 - Math.min(0.5, into * 1.5 * dt);
}

/* ───────────── Zones ───────────── */
const isKund = (z) => /water|kund|heal/i.test(z.type);
const isBush = (z) => /bush|stealth/i.test(z.type);

function updateZones(dt) {
  const pos = player.mesh.position;
  let inWater = false;
  let inBush = false;
  for (const z of zones) {
    const p = centreOf(z);
    if (Math.hypot(pos.x - p.x, pos.z - p.z) > radiusOf(z)) continue;
    if (isKund(z)) inWater = true;
    if (isBush(z)) inBush = true;
  }
  if (inWater) player.hp = Math.min(100, player.hp + CONFIG.heal * dt);
  if (inBush !== player.hidden) {
    player.hidden = inBush;
    for (const { material, opacity } of stealthMaterials) {
      material.opacity = inBush ? opacity * 0.35 : opacity;
    }
  }
}

/* ───────────── Hoof Dust ───────────── */
function makeDustTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(190,150,110,0.9)');
  grad.addColorStop(1, 'rgba(190,150,110,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const dustTexture = makeDustTexture();
const dust = Array.from({ length: 80 }, () => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: dustTexture, transparent: true, depthWrite: false })
  );
  sprite.visible = false;
  scene.add(sprite);
  return { sprite, life: 0 };
});
let dustIndex = 0;
let dustTimer = 0;
const HOOF_OFFSET = 18; // distance from Rath origin to the hooves; tune to your model

function updateDust(dt) {
  dustTimer += dt;
  if (player.sprinting && dustTimer > 0.03) {
    dustTimer = 0;
    const d = dust[dustIndex++ % dust.length];
    const side = (Math.random() - 0.5) * 16;
    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);
    d.sprite.position.set(
      player.mesh.position.x + fx * HOOF_OFFSET + fz * side,
      3,
      player.mesh.position.z + fz * HOOF_OFFSET - fx * side
    );
    d.sprite.visible = true;
    d.life = 1;
  }
  for (const d of dust) {
    if (d.life <= 0) continue;
    d.life -= dt * 1.4;
    d.sprite.position.y += 10 * dt;
    d.sprite.scale.setScalar(6 + (1 - d.life) * 22);
    d.sprite.material.opacity = Math.max(0, d.life) * 0.6;
    d.sprite.visible = d.life > 0;
  }
}

/* ───────────── HUD + Radar ───────────── */
function updateHUD() {
  if (hpFill) hpFill.style.width = `${player.hp}%`;
  if (staminaFill) staminaFill.style.width = `${(player.stamina / CONFIG.stamina.max) * 100}%`;
  if (gearLabel) gearLabel.textContent = player.sprinting ? 'DAUD' : 'CHAAL';
}

function drawMinimap() {
  const w = minimap.width;
  const h = minimap.height;
  const scale = w / 2 / CONFIG.radarRange;
  const pos = player.mesh.position;
  // North-up (+Z), centred on the player
  const sx = (x) => w / 2 - (x - pos.x) * scale;
  const sy = (z) => h / 2 - (z - pos.z) * scale;

  const dot = (o, color) => {
    const p = centreOf(o);
    radar.fillStyle = color;
    radar.beginPath();
    radar.arc(sx(p.x), sy(p.z), Math.max(2, radiusOf(o) * scale), 0, Math.PI * 2);
    radar.fill();
  };

  radar.clearRect(0, 0, w, h);
  radar.save();
  radar.beginPath();
  radar.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
  radar.clip();
  radar.fillStyle = '#0b0705';
  radar.fillRect(0, 0, w, h);

  const size = CONFIG.half * 2 * scale;
  radar.fillStyle = '#2a1b14';
  radar.fillRect(sx(CONFIG.half), sy(CONFIG.half), size, size);
  radar.strokeStyle = '#c9a045';
  radar.lineWidth = 2;
  radar.strokeRect(sx(CONFIG.half), sy(CONFIG.half), size, size);

  zones.filter(isKund).forEach((z) => dot(z, '#2e9fd6'));
  colliders.forEach((c) => dot(c, '#8a7b6d'));

  radar.translate(w / 2, h / 2);
  radar.rotate(-player.heading);
  radar.fillStyle = '#ffd966';
  radar.beginPath();
  radar.moveTo(0, -8);
  radar.lineTo(5, 6);
  radar.lineTo(0, 3);
  radar.lineTo(-5, 6);
  radar.closePath();
  radar.fill();
  radar.restore();
}

/* ───────────── Loop ───────────── */
const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (player.mesh) {
    updateMovement(dt);
    updateZones(dt);
    updateDust(dt);
    player.mesh.updateAnimation?.(dt, player.speed, player.steer * 0.5); // radians
    updateCameraPOV(camera, player.mesh, povMode, dt);
    updateHUD();
    drawMinimap();
  }
  renderer.render(scene, camera);
});
