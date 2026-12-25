import { Boxes, sight } from './world';
/** Which enemy you mean. Used by the server to aim and by the browser to colour the crosshair, so both always agree. */
export interface Mark { x: number; y: number; z: number; r: number }
/** p: your feet. An enemy under the crosshair wins; otherwise the nearest one roughly ahead, to help thumbs. Enemies behind a wall do not count. */
export function pickAim<T extends Mark>(list: T[], p: { x: number; y: number; z: number }, yaw: number, pitch: number, range: number, boxes: Boxes, cone = .75): T | null {
  let best: T | null = null, bs = 1e9; const c = Math.cos(pitch), ax = Math.sin(yaw) * c, ay = Math.sin(pitch), az = Math.cos(yaw) * c, ac = (v: number) => Math.acos(Math.max(-1, Math.min(1, v)));
  for (const m of list) { const dx = m.x - p.x, dy = m.y - p.y - 1.2, dz = m.z - p.z, d = Math.hypot(dx, dy, dz) || 1; if (d - m.r > range) continue; const ang = ac((dx * ax + dy * ay * .5 + dz * az) / d), sharp = ac((dx * ax + dy * ay + dz * az) / d) < .04 + (m.r + .8) / d; if (!sharp && ang > cone + (d < 5 ? 1.1 : 0) + m.r / (d + 1)) continue; const s = d * (1 + ang * 1.6) * (sharp && d > 5 ? .22 : 1); if (s < bs && (d < 5 || sight(boxes, p.x, p.y + 1.35, p.z, dx / d, (dy - .15) / d, dz / d, d) >= d - m.r - 1)) { bs = s; best = m; } }
  return best;
}
