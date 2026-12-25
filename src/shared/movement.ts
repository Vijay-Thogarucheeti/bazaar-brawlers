import { LANE } from './config';
/** One movement step. Runs on the server (truth) and in the browser (prediction), so both agree. */
export interface Mover { x: number; y: number; z: number; vz: number; runT: number }
export const GRAVITY = 1500, JUMP_V = 560;
export function stepMove(m: Mover, mx: number, my: number, speed: number, left: number, right: number, dt: number) {
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  m.runT = len > 0.6 ? Math.min(1, m.runT + dt * 3) : 0; // holding a direction turns a walk into a run
  const v = speed * (0.72 + 0.28 * m.runT);
  m.x = Math.max(left + 24, Math.min(right - 24, m.x + mx * v * dt));
  m.y = Math.max(LANE.min, Math.min(LANE.max, m.y + my * v * 0.62 * dt));
  if (m.z > 0 || m.vz > 0) {
    m.z += m.vz * dt; m.vz -= GRAVITY * dt;
    if (m.z <= 0) { m.z = 0; m.vz = 0; }
  }
}
export function jump(m: Mover) { if (m.z === 0 && m.vz === 0) { m.vz = JUMP_V; return true; } return false; }
