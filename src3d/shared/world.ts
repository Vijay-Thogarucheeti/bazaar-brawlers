/** The solid shapes of the land. Made from a seed, so the server and every phone agree on every wall. */
export interface Box { x: number; z: number; y0: number; y1: number; w: number; d: number; kind: 'tower' | 'low' | 'bridge' | 'fallen' | 'pad' | 'wreck' | 'gate'; hue: number }
/** The shape of the land: an uneven island with four battle sites joined by roads, and a river. */
export interface Land { cx: number; cz: number; base: number; ph: [number, number, number]; sites: [number, number][]; roads: [number, number, number, number][]; river: { a: number; off: number; amp: number; ph: number } }
export type Boxes = Box[] & { land: Land; grid: Map<number, Box[]> };
export const PLAZA = 34, CEIL = 120, RIVER = 9;
export const rng = (s: number) => () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
/** distance from the middle of the land to its cliff, in direction a */
export const coast = (l: Land, a: number) => l.base * (1 + .20 * Math.sin(2 * a + l.ph[0]) + .11 * Math.sin(3 * a + l.ph[1]) + .05 * Math.sin(7 * a + l.ph[2]));
export const inland = (l: Land, x: number, z: number) => coast(l, Math.atan2(z - l.cz, x - l.cx)) - Math.hypot(x - l.cx, z - l.cz);
/** how far a point is from the middle of the river */
export const riverAt = (l: Land, x: number, z: number) => { const c = Math.cos(l.river.a), s = Math.sin(l.river.a), u = (x - l.cx) * c + (z - l.cz) * s, v = -(x - l.cx) * s + (z - l.cz) * c; return Math.abs(v - l.river.off - l.river.amp * Math.sin(u * .019 + l.river.ph)); };
export const roadAt = (l: Land, x: number, z: number) => { let b = 1e9; for (const [ax, az, bx, bz] of l.roads) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
export function landOf(seed: number): Land {
  const r = rng(seed * 131 + 7), m = r() < .5 ? -1 : 1, turn = r() * 6.283, c = Math.cos(turn), s = Math.sin(turn), at = (x: number, z: number): [number, number] => { x *= m; return [Math.round(x * c - z * s), Math.round(x * s + z * c)]; };
  const sites = [at(0, 0), at(128, -58), at(52, -196), at(-112, -128)], [cx, cz] = at(12, -96), roads = sites.map((p, i): [number, number, number, number] => { const q = sites[(i + 1) % 4]; return [p[0], p[1], q[0], q[1]]; }); const e = at(-150, 20); roads.push([sites[0][0], sites[0][1], e[0], e[1]]);
  return { cx, cz, base: 232, ph: [r() * 6.28, r() * 6.28, r() * 6.28], sites, roads, river: { a: turn + 1.1 + r() * .5, off: -6 + r() * 30, amp: 24 + r() * 14, ph: r() * 6.28 } };
}
const cache = new Map<number, Boxes>(), CG = 24, key = (x: number, z: number) => Math.floor(x / CG) * 4096 + Math.floor(z / CG);
export function city(seed: number): Boxes {
  const have = cache.get(seed); if (have) return have;
  const l = landOf(seed), r = rng(seed * 7919), out = [] as unknown as Boxes, add = (x: number, z: number, y0: number, y1: number, w: number, d: number, kind: Box['kind']) => { out.push({ x, z, y0, y1, w, d, kind, hue: r() }); }, site = (x: number, z: number) => Math.min(...l.sites.map(s => Math.hypot(x - s[0], z - s[1]))), boss = l.sites[3];
  const free = (x: number, z: number, pad: number) => inland(l, x, z) > pad + 8 && site(x, z) > PLAZA + 6 + pad && roadAt(l, x, z) > pad + 5 && riverAt(l, x, z) > RIVER + pad;
  // the grand palace, behind the last battle site and facing it
  const ox = boss[0] - l.cx, oz = boss[1] - l.cz, ol = Math.hypot(ox, oz), ux = ox / ol, uz = oz / ol, alongX = Math.abs(ux) > Math.abs(uz), px = boss[0] + ux * 64, pz = boss[1] + uz * 64; add(px, pz, 0, 30, 34, 34, 'tower'); add(px, pz, 30, 46, 22, 22, 'tower'); add(px, pz, 46, 58, 13, 13, 'tower'); for (const s of [-1, 1]) { const qx = px + (alongX ? 0 : s * 33), qz = pz + (alongX ? s * 33 : 0); add(qx, qz, 0, 22, 17, 17, 'tower'); add(qx, qz, 22, 33, 11, 11, 'tower'); add(px + (alongX ? 0 : s * 22), pz + (alongX ? s * 22 : 0), 0, 13, 12, 12, 'low'); }
  // great gates where the roads reach each site
  for (const [ax, az, bx, bz] of l.roads) { const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; for (const [sx, sz, k] of [[ax, az, 1], [bx, bz, -1]] as const) { const gx = sx + dx * k * (PLAZA + 11), gz = sz + dz * k * (PLAZA + 11); if (site(gx, gz) < PLAZA + 8 || inland(l, gx, gz) < 14 || L < 60) continue; for (const e of [-1, 1]) { const tx = gx - dz * e * 10.5, tz = gz + dx * e * 10.5; add(tx, tz, 0, 17, 7, 7, 'gate'); } } }
  const CELL = 27, N = 11; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const x = l.cx + i * CELL + (r() - .5) * 8, z = l.cz + j * CELL + (r() - .5) * 8, k = r(), w = 9 + r() * 7, d = 9 + r() * 7, h = r(), t = r(); if (!free(x, z, Math.max(w, d) * .6) || Math.hypot(x - px, z - pz) < 56) continue; const near = site(x, z), town = near < 88 ? .62 : .34;
    if (k < town * .62) { const H = 13 + h * 28; add(x, z, 0, H, w, d, 'tower'); if (t < .5) add(x, z, H, H + 5 + h * 9, w * .62, d * .62, 'tower'); } else if (k < town) add(x, z, 0, 4.5 + h * 5, w + 2, d + 2, 'low'); else if (k < town + .10) { const f = t < .5; if (free(x, z, 15)) add(x, z, 0, 7, f ? 26 : 7, f ? 7 : 26, 'fallen'); }
  }
  // floating islands with shrines, high over the land
  for (let i = 0; i < 16; i++) { const a = i * 2.399, q = 40 + 170 * Math.sqrt((i + .5) / 16), x = l.cx + Math.cos(a) * q, z = l.cz + Math.sin(a) * q, y = 15 + r() * 34, s = 12 + r() * 12; if (site(x, z) < 26 || out.some(b => b.y1 > y - 9 && Math.abs(b.x - x) < (b.w + s) / 2 + 2 && Math.abs(b.z - z) < (b.d + s) / 2 + 2)) continue; add(x, z, y, y + 1.2, s, s, 'pad'); if (s > 15) add(x, z, y + 1.2, y + 8, s * .42, s * .42, 'tower'); }
  for (let i = 0; i < 9; i++) { const [ax, az, bx, bz] = l.roads[i % l.roads.length], t = .3 + r() * .4, x = ax + (bx - ax) * t + (r() - .5) * 70, z = az + (bz - az) * t + (r() - .5) * 70, y = 15 + r() * 16, f = r() < .5; if (out.some(b => b.kind === 'pad' && Math.hypot(b.x - x, b.z - z) < 26)) continue; add(x, z, y, y + 1.2, f ? 32 : 5, f ? 5 : 32, 'bridge'); }
  for (const s of l.sites) for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * .4, q = 25 + r() * 7; add(s[0] + Math.cos(a) * q, s[1] + Math.sin(a) * q, 0, 1.3, 2 + r() * 2.2, 2 + r() * 2.2, 'wreck'); }
  out.land = l; out.grid = new Map(); for (const b of out) for (let gx = Math.floor((b.x - b.w / 2 - 4) / CG); gx <= Math.floor((b.x + b.w / 2 + 4) / CG); gx++) for (let gz = Math.floor((b.z - b.d / 2 - 4) / CG); gz <= Math.floor((b.z + b.d / 2 + 4) / CG); gz++) { const k = gx * 4096 + gz, a = out.grid.get(k); if (a) a.push(b); else out.grid.set(k, [b]); }
  cache.set(seed, out); return out;
}
/** Your own copy of the land, whose buildings can be broken without touching anybody else's. */
export function cityCopy(seed: number): Boxes {
  const src = city(seed), to = new Map<Box, Box>(), out = src.map(b => { const c = { ...b }; to.set(b, c); return c; }) as unknown as Boxes; out.land = src.land; out.grid = new Map(); for (const [k, l] of src.grid) out.grid.set(k, l.map(b => to.get(b)!)); return out;
}
/** how many storeys a building has; 0 means it cannot be broken */
export const storeys = (b: Box) => (b.kind === 'tower' ? Math.max(1, Math.round((b.y1 - b.y0) / 5.2)) : b.kind === 'low' ? 2 : b.kind === 'gate' ? 3 : 0);
/** the part of a stack of towers that stands highest: that is what breaks first */
export const topOf = (all: Boxes, full: Box[], i: number, left: (i: number) => number): number => { for (let j = 0; j < full.length; j++) if (j !== i && full[j].kind === 'tower' && Math.abs(full[j].y0 - full[i].y1) < .1 && Math.hypot(full[j].x - full[i].x, full[j].z - full[i].z) < 6 && left(j) > 0) return topOf(all, full, j, left); return i; };
/** sets a building to its height when n storeys are left; the lowest storey of the ground always stays as a ruin */
export const cutTo = (b: Box, full: Box, n: number) => { const s = storeys(full); b.y1 = full.y0 + (full.y1 - full.y0) * n / s; b.y0 = full.y0; b.w = full.w; b.d = full.d; if (n <= 0) { b.y0 = b.y1 = -999; b.w = b.d = 0; } };
const NONE: Box[] = []; export const boxesNear = (b: Boxes, x: number, z: number) => b.grid.get(key(x, z)) ?? NONE;
/** Pushes an upright body out of the boxes. Returns true when it is standing on something. */
export function collide(boxes: Boxes, p: { x: number; y: number; z: number; vy: number }, r: number, h: number): boolean {
  let ground = false;
  if (p.y <= 0) { p.y = 0; if (p.vy <= 0) { p.vy = 0; ground = true; } }
  for (const b of boxesNear(boxes, p.x, p.z)) {
    const hx = b.w / 2 + r, hz = b.d / 2 + r, dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) >= hx || Math.abs(dz) >= hz || p.y >= b.y1 || p.y + h <= b.y0) continue;
    const px = hx - Math.abs(dx), pz = hz - Math.abs(dz), up = b.y1 - p.y, dn = p.y + h - b.y0;
    if (up < .55 || (up < px && up < pz && p.vy <= 0 && up < 1.4)) { p.y = b.y1; if (p.vy < 0) p.vy = 0; ground = true; }
    else if (dn < px && dn < pz && dn < 1.4) { p.y = b.y0 - h; if (p.vy > 0) p.vy = 0; }
    else if (px < pz) p.x += Math.sign(dx || 1) * px; else p.z += Math.sign(dz || 1) * pz;
  }
  const l = boxes.land, e = inland(l, p.x, p.z) - 3; if (e < 0) { const d = Math.hypot(p.x - l.cx, p.z - l.cz) || 1, k = (d + e) / d; p.x = l.cx + (p.x - l.cx) * k; p.z = l.cz + (p.z - l.cz) * k; } if (p.y > CEIL) { p.y = CEIL; if (p.vy > 0) p.vy = 0; }
  return ground;
}
/** How far a straight line goes before it hits a wall. */
export function sight(boxes: Box[], x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number) {
  let best = max; if (dy < -1e-4) best = Math.min(best, -y / dy);
  for (const b of boxes) {
    if (Math.abs(b.x - x) > max + b.w || Math.abs(b.z - z) > max + b.d) continue;
    let t0 = 0, t1 = best; const test = (o: number, d: number, lo: number, hi: number) => { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; return; } let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); };
    test(x, dx, b.x - b.w / 2, b.x + b.w / 2); if (t1 < t0) continue; test(z, dz, b.z - b.d / 2, b.z + b.d / 2); if (t1 < t0) continue; test(y, dy, b.y0, b.y1); if (t1 >= t0 && t0 > .01) best = Math.min(best, t0);
  }
  return best;
}
