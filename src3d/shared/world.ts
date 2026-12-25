/** The ruined city's solid shapes. Made from a seed, so the server and every phone agree on every wall. */
export interface Box { x: number; z: number; y0: number; y1: number; w: number; d: number; kind: 'tower' | 'low' | 'bridge' | 'fallen' | 'pad' | 'wreck'; hue: number }
export const PLAZA = 34, EDGE = 118, CEIL = 62;
export const rng = (s: number) => () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
const cache = new Map<number, Box[]>();
export function city(seed: number): Box[] {
  const have = cache.get(seed); if (have) return have;
  const r = rng(seed * 7919), out: Box[] = [], add = (x: number, z: number, y0: number, y1: number, w: number, d: number, kind: Box['kind']) => out.push({ x, z, y0, y1, w, d, kind, hue: r() });
  const CELL = 25;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const x = i * CELL + (r() - .5) * 5, z = j * CELL + (r() - .5) * 5, d = Math.hypot(x, z); if (d < PLAZA + 11 || d > EDGE - 6) continue;
    const k = r(), w = 9 + r() * 6, dd = 9 + r() * 6;
    if (k < .56) { const h = 14 + r() * 30 + d * .1; add(x, z, 0, h, w, dd, 'tower'); if (r() < .5) add(x + (r() - .5) * 3, z + (r() - .5) * 3, h, h + 4 + r() * 9, w * .6, dd * .6, 'tower'); }
    else if (k < .82) add(x, z, 0, 4 + r() * 5, w + 2, dd + 2, 'low');
    else if (k < .93) { const flip = r() < .5; add(x, z, 0, 6.5, flip ? 23 : 8, flip ? 8 : 23, 'fallen'); }
  }
  // sky bridges and landing pads to fly between
  for (let i = 0; i < 7; i++) { const a = i * .9 + r() * .5, q = 58 + r() * 34, y = 12 + r() * 18, flip = r() < .5; add(Math.cos(a) * q, Math.sin(a) * q, y, y + 1.2, flip ? 30 : 5, flip ? 5 : 30, 'bridge'); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + r() * .4, q = 42 + r() * 12, y = 9 + r() * 9; add(Math.cos(a) * q, Math.sin(a) * q, y, y + 1, 9, 9, 'pad'); }
  for (let i = 0; i < 9; i++) { const a = i * .7 + r() * .3, q = 24 + r() * 8; add(Math.cos(a) * q, Math.sin(a) * q, 0, 1.3, 2 + r() * 2.2, 2 + r() * 2.2, 'wreck'); }
  cache.set(seed, out); return out;
}
/** Pushes an upright body out of the boxes. Returns true when it is standing on something. */
export function collide(boxes: Box[], p: { x: number; y: number; z: number; vy: number }, r: number, h: number): boolean {
  let ground = false;
  if (p.y <= 0) { p.y = 0; if (p.vy <= 0) { p.vy = 0; ground = true; } }
  for (const b of boxes) {
    const hx = b.w / 2 + r, hz = b.d / 2 + r, dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) >= hx || Math.abs(dz) >= hz || p.y >= b.y1 || p.y + h <= b.y0) continue;
    const px = hx - Math.abs(dx), pz = hz - Math.abs(dz), up = b.y1 - p.y, dn = p.y + h - b.y0;
    if (up < .55 || (up < px && up < pz && p.vy <= 0 && up < 1.4)) { p.y = b.y1; if (p.vy < 0) p.vy = 0; ground = true; }
    else if (dn < px && dn < pz && dn < 1.4) { p.y = b.y0 - h; if (p.vy > 0) p.vy = 0; }
    else if (px < pz) p.x += Math.sign(dx || 1) * px; else p.z += Math.sign(dz || 1) * pz;
  }
  const d = Math.hypot(p.x, p.z); if (d > EDGE) { p.x *= EDGE / d; p.z *= EDGE / d; } if (p.y > CEIL) { p.y = CEIL; if (p.vy > 0) p.vy = 0; }
  return ground;
}
/** How far a straight line goes before it hits a wall. */
export function sight(boxes: Box[], x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number) {
  let best = max; if (dy < -1e-4) best = Math.min(best, -y / dy);
  for (const b of boxes) {
    let t0 = 0, t1 = best; const test = (o: number, d: number, lo: number, hi: number) => { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; return; } let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); };
    test(x, dx, b.x - b.w / 2, b.x + b.w / 2); if (t1 < t0) continue; test(z, dz, b.z - b.d / 2, b.z + b.d / 2); if (t1 < t0) continue; test(y, dy, b.y0, b.y1); if (t1 >= t0 && t0 > .01) best = Math.min(best, t0);
  }
  return best;
}
