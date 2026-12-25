import { BAL } from './data';
import { Boxes, collide } from './world';
/** One movement step, shared by the server (truth) and the browser (prediction). */
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; ground: boolean; fly: boolean; stam: number }
export interface Input { /** direction on the ground, -1..1 */ x: number; z: number; /** -1 down, 1 up */ v: number; boost: boolean }
/** one number that slows or speeds up everyone's running and flying */
export const PACE = .7;
export const GRAV = 30, JUMP = 12.5, H = 1.8, R = .5;
export function stepBody(b: Body, i: Input, speed: number, boxes: Boxes, dt: number, slow = 1) {
  speed *= PACE; let l = Math.hypot(i.x, i.z), ix = i.x, iz = i.z; if (l > 1) { ix /= l; iz /= l; l = 1; }
  const boost = i.boost && b.stam > 1 && (l > .3 || (b.fly && i.v !== 0)), top = speed * slow * (b.fly ? (boost ? 3 : 1.6) : boost ? 1.6 : 1), k = 1 - Math.exp(-(b.fly ? (l > .1 ? 3.1 : 2.1) : b.ground ? (l > .1 ? 11 : 15) : 4) * dt);
  b.vx += (ix * top - b.vx) * k; b.vz += (iz * top - b.vz) * k; b.stam = Math.max(0, Math.min(BAL.stamina, b.stam + (boost ? -BAL.boostCost * (b.fly ? .8 : 1) : BAL.staminaRegen) * dt));
  if (b.fly) b.vy += (i.v * speed * (boost ? 2.4 : 1.25) - b.vy) * k; else b.vy = Math.max(-38, b.vy - GRAV * dt);
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.ground = collide(boxes, b, R, H);
  if (b.fly && b.ground && i.v < 0) b.fly = false; // land by flying into the ground
}
export function jumpBody(b: Body) { if (b.fly) return; if (b.ground) { b.vy = JUMP; b.ground = false; } else { b.fly = true; b.vy = Math.max(b.vy, 4); } } // a second press in the air starts flying
