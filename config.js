// The bare "three" mapping points at the esm.sh home page, so the versioned URL is imported here once.
import * as THREE from 'https://esm.sh/three@0.160.0';
export { THREE };
export const CFG = {
  SIZE: 4500, SEG: 180, TEX: 512,
  HEIGHT: 260, BASE: 0.35,
  WALL_R: 2200, WALL_H: 520, WALL_DISP: 85,
  LIMIT: 2070, BOTS: 14, SPEED: 240, SPRINT: 420, TURN: 1.8
};
