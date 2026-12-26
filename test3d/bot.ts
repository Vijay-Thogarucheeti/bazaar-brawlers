import { Q, Snap } from '../src3d/shared/net';
/** Plays from snapshots only, like a browser would. */
export function think(s: Snap, me: number, skill = .8) {
  const p = s.p.find(p => p[0] === me), o = { x: 0, z: 0, v: 0, b: 0, y: 0, p: 0, press: [] as ('j' | 'd' | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 't')[] }; if (!p || p[8] & 8) return o;
  const x = p[1] / Q, y = p[2] / Q, z = p[3] / Q, ok = Math.random() < skill;
  if (ok) for (const h of s.h) {
    const hx = h[2] / Q, hz = h[4] / Q, a = h[5] / Q, d = Math.hypot(x - hx, z - hz);
    if (h[1] === 0 && d < a + 1.2) { o.x = (x - hx) / (d || 1) || 1; o.z = (z - hz) / (d || 1); if (h[7] < 6) o.press.push('d'); return o; }
    if (h[1] === 2 && h[7] === 0 && Math.abs(d - a * h[8] / 100) < 6 && y < .5) o.press.push('j');
    if ((h[1] === 1 || h[1] === 3) && d < 45) { const w = h[6] / 100, along = (x - hx) * Math.sin(w) + (z - hz) * Math.cos(w), off = (x - hx) * Math.cos(w) - (z - hz) * Math.sin(w); if (along > -2 && Math.abs(off) < 5) { const g = Math.sign(off) || 1; o.x = Math.cos(w) * g; o.z = -Math.sin(w) * g; if (h[7] < 8) o.press.push('d'); return o; } }
  }
  const go = (tx: number, tz: number) => { const d = Math.hypot(tx - x, tz - z) || 1; o.x = (tx - x) / d; o.z = (tz - z) / d; return d; };
  const down = s.p.filter(q => q[8] & 8).sort((a, b) => Math.hypot(a[1] - p[1], a[3] - p[3]) - Math.hypot(b[1] - p[1], b[3] - p[3]))[0];
  if (down) { const rank = s.p.filter(q => !(q[8] & 8)).map(q => ({ s: q[0], d: Math.hypot(q[1] - down[1], q[3] - down[3]) })).sort((a, b) => a.d - b.d).findIndex(q => q.s === me); if (rank < 2) { if (go(down[1] / Q, down[3] / Q) < 2.5) { o.x = o.z = 0; o.b = 4; } return o; } }
  const kit = p[7] < 65 && s.kits.map(k => ({ x: k[1] / Q, z: k[3] / Q })).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (kit && go(kit.x, kit.z) < 22) return o;
  const f = s.e.map(e => ({ x: e[2] / Q, y: e[3] / Q, z: e[4] / Q, r: 1 })); if (s.boss && s.boss.a !== 9 && !s.boss.inv) f.push({ x: s.boss.x / Q, y: s.boss.y / Q, z: s.boss.z / Q, r: 3.4 }); const t = f.sort((a, b) => Math.hypot(a.x - x, (a.y - y) * 1.3, a.z - z) - Math.hypot(b.x - x, (b.y - y) * 1.3, b.z - z))[0]; if (!t || Math.hypot(t.x - x, t.z - z) > 80) { const d = go(s.st[0], s.st[1]); if (d < 12) o.x = o.z = 0; else { o.y = Math.atan2(s.st[0] - x, s.st[1] - z); if (d > 40) { if (!(p[8] & 4)) o.press.push('j'); o.v = y < 45 ? 1 : 0; o.b = 2; } else if (p[8] & 4) o.v = -1; } return o; }
  const d = go(t.x, t.z), D = Math.hypot(d, t.y - y - 1); o.y = Math.atan2(t.x - x, t.z - z); o.p = Math.atan2(t.y - y - 1, d); if (D < t.r + 1.8) { o.x *= .1; o.z *= .1; }
  if (D < t.r + 4) o.b = 1; if (p[12] === 0 && D < 24) o.press.push(0); for (const k of [6, 1, 7, 2, 8, 3, 9, 4] as const) if (p[12 + k] === 0 && D < 11) { o.press.push(k); break; } if ((p[23] >= 100 || p[8] & 128) && D < 14) o.press.push('t'); if (p[11] >= 100 && (s.boss || s.e.length > 4)) o.press.push(5);
  if (t.y - y > 3 && t.r < 2 && p[10] > 40) { if (!(p[8] & 4)) o.press.push('j'); else o.v = 1; } else if (p[8] & 4) o.v = t.y - y > 1.5 ? 1 : -1;
  return o;
}
