// The bare "three" mapping points at the esm.sh home page, so the versioned URL is imported here once.
import * as THREE from 'https://esm.sh/three@0.160.0';
export { THREE };
export const CFG = {
  SIZE: 14000, SEG: 320, TEX: 512,
  HEIGHT: 260, BASE: 0.35,
  WALL_R: 6850, WALL_H: 800, WALL_DISP: 85,
  LIMIT: 6700, BOTS: 14, SPEED: 240, SPRINT: 360, TURN: 1.8
};
