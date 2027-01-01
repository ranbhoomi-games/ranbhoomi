import { THREE } from './config.js';
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1526);
export const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 1, 8000);
scene.add(new THREE.HemisphereLight(0xb9a2d8, 0x3a1c12, 2.1));
const sun = new THREE.DirectionalLight(0xffb070, 1.8);
sun.position.set(0.6, 0.7, 0.3);
scene.add(sun);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
