import { heroOf } from '../src/shared/config';
import type { Snap } from '../src/shared/protocol';
/** A simple player used by every test. Reads the same snapshots a browser gets and only presses buttons. */
export function think(s: Snap, me: number, hero: string, skill = 1) {
  const p = s.p.find(p => p[0] === me), h = heroOf(hero);
  const out = { x: 0, y: 0, a: 0 as 0 | 1, r: 0 as 0 | 1, jump: false, spec: false };
  if (!p || p[5] === 7) return out;
  const [, x, y] = p;
  const danger = s.h.find(z => (z[1] === 'circle' && Math.hypot(z[2] - x, (z[3] - y) * 1.5) < z[4] + 20) || ((z[1] === 'beam' || z[1] === 'lane') && Math.abs(z[3] - y) < z[5] + 8 && (x - z[2]) * z[4] > -30));
  const ring = s.h.find(z => z[1] === 'ring' && z[6] === 0 && Math.abs(Math.hypot(z[2] - x, (z[3] - y) * 1.5) - z[4] * (z[7] / 100)) < 70);
  if (ring && Math.random() < skill) out.jump = true;
  if (danger && Math.random() < skill) {
    if (danger[1] === 'circle') { out.x = x >= danger[2] ? 1 : -1; out.y = y >= danger[3] ? .6 : -.6; if (x < s.b[0] + 50) out.x = 1; if (x > s.b[1] - 50) out.x = -1; }
    else out.y = danger[3] > 85 ? -1 : 1;
    return out;
  }
  const down = s.p.filter(q => q[5] === 7).sort((a, b) => Math.abs(a[1] - x) - Math.abs(b[1] - x))[0];
  const rank = s.p.filter(q => q[5] !== 7).map(q => ({ s: q[0], d: down ? Math.abs(q[1] - down[1]) : 0 })).sort((a, b) => a.d - b.d).findIndex(q => q.s === me);
  if (down && rank < 2) { const dx = down[1] - x, dy = down[2] - y; if (Math.hypot(dx, dy * 1.5) < 55) out.r = 1; else { out.x = Math.sign(dx); out.y = Math.max(-1, Math.min(1, dy / 20)); } return out; }
  const kit = p[6] < 70 && s.kits.sort((a, b) => Math.abs(a[1] - x) - Math.abs(b[1] - x))[0];
  if (kit && Math.abs(kit[1] - x) < 450) { const dx = kit[1] - x, dy = kit[2] - y; out.x = Math.max(-1, Math.min(1, dx / 20)); out.y = Math.max(-1, Math.min(1, dy / 20)); return out; }
  const foes: [number, number, number][] = s.e.map(e => [e[2], e[3], 24]); if (s.boss && s.boss.a !== 99) foes.push([s.boss.x, s.boss.y, 60]);
  const t = foes.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0];
  if (!t) { if (s.go) out.x = 1; return out; }
  const dx = t[0] - x, dy = t[1] - y, want = h.ranged ? 230 : h.range * .7 + t[2] * .4;
  if (Math.abs(dy) > 12) out.y = Math.sign(dy);
  if (Math.abs(dx) > want) out.x = Math.sign(dx); else if (p[4] !== Math.sign(dx)) out.x = Math.sign(dx) * .3;
  if (Math.abs(dx) < want + 40 && Math.abs(dy) < 30) { out.a = 1; if (p[7] === 0) out.spec = true; }
  return out;
}
