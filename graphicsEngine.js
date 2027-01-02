import { THREE } from './config.js';
import { ShaderPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'https://esm.sh/three@0.160.0/examples/jsm/shaders/FXAAShader.js';
import { EffectComposer } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/OutputPass.js';
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 1, 8000);

const PRESETS = [
  { name: 'Patal Ember Twilight', az: 0.8, el: 0.47, zenith: [9, 7, 26], mid: [62, 24, 66], horizon: [166, 98, 66], below: [48, 22, 24],
    fog: 0x1d1a20, disc: [255, 172, 104], light: 0xffc47a, power: 3.2, hemiSky: 0x8f97b4, hemiGround: 0x34302c },
  { name: 'Kurukshetra Golden Sunset', az: 0.8, el: 0.32, zenith: [26, 44, 92], mid: [104, 96, 142], horizon: [240, 128, 48], below: [82, 52, 34],
    fog: 0x8a4a22, disc: [255, 220, 140], light: 0xffc873, power: 2.9, hemiSky: 0x7c93c8, hemiGround: 0x6a3c1c }
];
const direction = (az, el) => new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));

// Paints an equirectangular sky in the layout Three.js expects.
function paintSky(p) {
  const W = 512, H = 256, cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d'), img = ctx.createImageData(W, H);
  const sun = direction(p.az, p.el), d = new THREE.Vector3();
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const lon = ((x + 0.5) / W - 0.5) * Math.PI * 2, lat = (0.5 - (y + 0.5) / H) * Math.PI;
    d.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    let c = d.y < 0 ? mix(p.horizon, p.below, -d.y * 6) : d.y < 0.3 ? mix(p.horizon, p.mid, Math.pow(d.y / 0.3, 0.7)) : mix(p.mid, p.zenith, (d.y - 0.3) / 0.6);
    const cloud = Math.max(0, Math.sin(lat * 38 + Math.sin(lon * 3) * 2.5) * Math.sin(lon * 5 + lat * 9)) * Math.max(0, 1 - Math.abs(d.y - 0.22) * 4);
    c = mix(c, p.below, cloud * 0.55);
    const facing = Math.max(0, d.dot(sun));
    c = mix(c, p.disc, Math.pow(facing, 24) * 0.55 + Math.pow(facing, 300) * 0.5);
    if (facing > 0.9992) c = [255, 244, 214];
    img.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const pmrem = new THREE.PMREMGenerator(renderer);
const skies = PRESETS.map(p => {
  const tex = paintSky(p), env = pmrem.fromEquirectangular(tex).texture;
  const dome = tex.clone(); // sphere UVs run mirrored to equirectangular ones
  dome.mapping = THREE.UVMapping; dome.wrapS = THREE.RepeatWrapping; dome.repeat.x = -1; dome.offset.x = 1;
  return { env, dome };
});
pmrem.dispose();

const dome = new THREE.Mesh(new THREE.SphereGeometry(3200, 32, 16),
  new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false, map: skies[0].dome }));
dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);

const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.95);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -240, right: 240, top: 240, bottom: -240, near: 100, far: 2400 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 2;
scene.add(hemi, sun, sun.target);

scene.fog = new THREE.FogExp2(0x2a140e, 0.0004);
scene.userData.sunColor = sun.color;
const offset = new THREE.Vector3();
let current = 0;
export function applySky(i) {
  current = i % PRESETS.length;
  const p = PRESETS[current];
  scene.environment = skies[current].env;
  scene.fog.color.set(p.fog);
  dome.material.map = skies[current].dome;
  sun.color.set(p.light); sun.intensity = p.power;
  hemi.color.set(p.hemiSky); hemi.groundColor.set(p.hemiGround);
  offset.copy(direction(p.az, p.el)).multiplyScalar(1200);
  return p.name;
}
export const nextSky = () => applySky(current + 1);
// Keeps the dome around the camera and the shadow map around the chariot.
export function followSky(focus) {
  dome.position.copy(camera.position);
  sun.target.position.copy(focus);
  sun.position.copy(focus).add(offset);
}
applySky(0);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Dust and spray: a fixed ring buffer. The CPU writes only at birth; the GPU animates.
export function createDust(count = 1500) {
  const geo = new THREE.BufferGeometry();
  const make = (name, n) => {
    const a = new THREE.BufferAttribute(new Float32Array(count * n), n).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a); return a;
  };
  const start = make('position', 3), vel = make('aVel', 3), info = make('aInfo', 4); // birth, life, size, water
  const uniforms = { uTime: { value: 0 }, uScale: { value: 1 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aVel; attribute vec4 aInfo; uniform float uTime, uScale; varying float vAlpha, vWater, vHue;
void main() {
  float age = uTime - aInfo.x, k = aInfo.y > 0.0 ? age / aInfo.y : 1.0;
  vHue = aInfo.w; vWater = step(0.5, aInfo.w) * step(aInfo.w, 1.5);
  vec3 p = position + aVel * mix((1.0 - exp(-2.0 * age)) * 0.5, age, vWater);
  p.y += mix(9.0 * age, -110.0 * age * age, vWater);
  vAlpha = k < 1.0 ? (1.0 - k) * smoothstep(0.0, 0.08, k) * mix(0.45, 0.85, vWater) : 0.0;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vAlpha > 0.0 ? min(140.0, aInfo.z * mix(1.0 + 2.5 * k, 1.0, vWater) * uScale / -mv.z) : 0.0;
}`,
    fragmentShader: `varying float vAlpha, vWater, vHue;
void main() {
  float a = smoothstep(0.5, mix(0.05, 0.3, vWater), length(gl_PointCoord - 0.5)) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.66, 0.47, 0.27), vec3(0.65, 0.93, 0.91), vWater), a);
  if (vHue > 1.5) gl_FragColor.rgb = vHue < 2.5 ? vec3(1.0, 0.68, 0.22) : vHue < 3.5 ? vec3(0.3, 0.95, 0.8) : vec3(1.0, 0.86, 0.4);
  gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(2.2));
  #include <colorspace_fragment>
}` }));
  points.frustumCulled = false; points.userData.noReflect = true; scene.add(points);
  let next = 0, dirty = false;
  return {
    emit(x, y, z, vx, vy, vz, life, size, water) {
      const i = next; next = (next + 1) % count;
      start.setXYZ(i, x, y, z); vel.setXYZ(i, vx, vy, vz); info.setXYZW(i, uniforms.uTime.value, life, size, water);
      dirty = true;
    },
    update(time) {
      uniforms.uTime.value = time;
      uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      if (dirty) start.needsUpdate = vel.needsUpdate = info.needsUpdate = true;
      dirty = false;
      return uniforms.uScale.value;
    }
  };
}

// Depth of field
const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture() });
const composer = new EffectComposer(renderer, target);
composer.renderTarget2.depthTexture = new THREE.DepthTexture();
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 200, aperture: 0.00018, maxblur: 0.0045 });
const lens = bokeh.materialBokeh;
lens.defines.DEPTH_PACKING = 0; // read the hardware depth texture
lens.uniforms.sharpRange = { value: 220 };
// A sharp zone around the focus, then a gradual ramp up to maxblur.
lens.fragmentShader = 'uniform float sharpRange;\n' + lens.fragmentShader.replace(/float factor =[^;]*;/,
  'float away = focus + viewZ; float factor = sign(away) * max(abs(away) - sharpRange, 0.0) * 0.05;');
// Reuse the main render's depth. The stock pass redraws the scene without terrain displacement.
bokeh.render = function (r, writeBuffer, readBuffer) {
  const u = this.uniforms;
  u.tColor.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture;
  u.nearClip.value = camera.near; u.farClip.value = camera.far;
  r.setRenderTarget(this.renderToScreen ? null : writeBuffer);
  this.fsQuad.render(r);
};
composer.addPass(bokeh);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
// Vignette and zone tint as a CSS layer, so the direct render path costs no extra pass.
const veil = document.createElement('div');
veil.style.cssText = 'position:fixed;inset:0;pointer-events:none';
renderer.domElement.after(veil);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uShadow: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3() },
    uWater: { value: 0 }, uFire: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uShadow, uLight; uniform float uWater, uFire; varying vec2 vUv;
void main() {
  vec3 x = texture2D(tDiffuse, vUv).rgb * 0.95;
    vec3 c = pow(clamp(x, 0.0, 1.0), vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += uShadow * (1.0 - l) * (1.0 - l) * 0.55;                                // split tone: shadows
  c = mix(c, c * uLight * 1.35, smoothstep(0.4, 0.95, l) * 0.4);              // split tone: highlights
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.15);                                  // gentle S-curve on top of ACES
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.1);                // saturation
  c *= mix(vec3(1.0), vec3(0.86, 1.05, 1.08), uWater) * mix(vec3(1.0), vec3(1.1, 0.98, 0.84), uFire);
  c *= 1.0 - 0.32 * smoothstep(0.35, 0.75, length(vUv - 0.5));                // vignette
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), 1.0);
}` });
composer.addPass(grade);
composer.addPass(new OutputPass());
const fxaa = new ShaderPass(FXAAShader);
composer.addPass(fxaa);
const sharpen = () => fxaa.uniforms.resolution.value.set(1 / (innerWidth * renderer.getPixelRatio()), 1 / (innerHeight * renderer.getPixelRatio()));
sharpen(); addEventListener('resize', sharpen);
// [shadow tint, highlight tint] for each sky preset.
const TONES = [[[16, 14, 22], [255, 170, 68]], [[16, 24, 43], [222, 168, 92]]];
addEventListener('resize', () => { composer.setSize(innerWidth, innerHeight); bokeh.uniforms.aspect.value = camera.aspect; });

// One entry per POV: Warrior Eye, 3/4, Close, Top-Down.
const LENS = [[0.0045, 250], [0.0045, 220], [0.0045, 160], [0.001, 300]];
let dofOn = false;
bokeh.enabled = false;
document.getElementById('dof').textContent = 'Depth of field off (B)';
export const toggleDof = () => (bokeh.enabled = dofOn = !dofOn);
export function renderFrame(view, focus, water, fire, dt) {
  const g = grade.uniforms, k = 1 - Math.exp(-2.5 * dt), [s, h] = TONES[current];
  g.uShadow.value.set(s[0], s[1], s[2]).divideScalar(255); g.uLight.value.set(h[0], h[1], h[2]).divideScalar(255);
  g.uWater.value += (water - g.uWater.value) * k; g.uFire.value += (fire - g.uFire.value) * k;
  veil.style.display = dofOn ? 'none' : 'block';
  if (!dofOn) {
    veil.style.background = `radial-gradient(ellipse, transparent 50%, #0000008c 100%), linear-gradient(rgba(40,210,190,${(g.uWater.value * 0.1).toFixed(3)}), rgba(40,210,190,${(g.uWater.value * 0.1).toFixed(3)})), linear-gradient(rgba(255,140,30,${(g.uFire.value * 0.1).toFixed(3)}), rgba(255,140,30,${(g.uFire.value * 0.1).toFixed(3)}))`;
    return renderer.render(scene, camera);
  }
  const u = bokeh.uniforms;
  u.focus.value = focus; u.maxblur.value = LENS[view][0]; u.sharpRange.value = LENS[view][1];
  composer.render();
}
