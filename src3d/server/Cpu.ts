import { BAL, FIRST, FORM, SECOND } from '../shared/data';
import type { Player, Sim } from './Sim';
/** A computer fighter for duels and team battles. It only presses the same buttons a person can. */
const SKILL = [{ see: .30, dodge: .18, hit: .55, power: .030, aim: .30, rest: .5 }, { see: .18, dodge: .45, hit: .8, power: .070, aim: .14, rest: .2 }, { see: .10, dodge: .78, hit: .97, power: .16, aim: .05, rest: 0 }];
interface Mind { next: number; side: number; turn: number; idle: number; fly: number; tx: number; tz: number }
export class Cpu {
  private minds = new Map<number, Mind>(); constructor(private s: Sim, private level: number) {}
  step() { for (const p of this.s.players) if (p.cpu && p.on) this.think(p); }
  private think(p: Player) {
    const s = this.s, k = SKILL[this.level] ?? SKILL[1], R = s.rnd; let m = this.minds.get(p.slot); if (!m) this.minds.set(p.slot, (m = { next: 0, side: R() < .5 ? -1 : 1, turn: 0, idle: 0, fly: 0, tx: 0, tz: 0 })); if (p.ko || s.time < m.next) return; m.next = s.time + k.see * (.7 + R() * .6);
    const foes = s.players.filter(q => q.on && !q.ko && q.team !== p.team), d = (q: Player) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), t = foes.sort((a, b) => d(a) + a.hp * .06 - d(b) - b.hp * .06)[0]; if (!t) { s.input(p.slot, { t: 'i', x: 0, z: 0, v: 0, b: 0, y: p.aimY, p: 0 }); return; }
    const D = d(t), dx = (t.x - p.x) / (D || 1), dz = (t.z - p.z) / (D || 1), err = (R() - .5) * k.aim * 2, y = Math.atan2(t.x - p.x, t.z - p.z) + err, pit = Math.atan2(t.y - p.y, Math.hypot(t.x - p.x, t.z - p.z) || 1), bow = !!p.hero.bow, press = (b: 'j' | 'd' | 't' | 0) => s.input(p.slot, { t: 'b', k: b, y, p: pit });
    // danger: step out of enemy places of power and away from flying weapons
    let ex = 0, ez = 0; for (const z of s.zones) { const o = z.by >= 0 ? s.by(z.by) : null; if (!o || o.team === p.team || !z.pw) continue; if (z.pw.shape === 'beam') { const a = (p.x - z.x) * Math.sin(z.yaw) + (p.z - z.z) * Math.cos(z.yaw), q = (p.x - z.x) * Math.cos(z.yaw) - (p.z - z.z) * Math.sin(z.yaw); if (a > 0 && Math.abs(q) < z.b + 2) { ex += Math.cos(z.yaw) * Math.sign(q || 1) * 2; ez -= Math.sin(z.yaw) * Math.sign(q || 1) * 2; } } else { const q = Math.hypot(p.x - z.x, p.z - z.z); if (q < z.a + 2.5) { ex += (p.x - z.x) / (q || 1) * 2; ez += (p.z - z.z) / (q || 1) * 2; } } }
    const near = s.shots.some(q => q.by >= 0 && s.by(q.by)?.team !== p.team && Math.hypot(q.x - p.x, q.y - p.y - 1, q.z - p.z) < 9 && (q.vx * (p.x - q.x) + q.vz * (p.z - q.z)) > 0); if ((near || ex || ez) && R() < k.dodge && p.stam > BAL.dodgeCost + 8) press('d');
    if (R() < .10) m.side = -m.side; if (R() < k.rest * .10) m.idle = s.time + .5 + R(); const want = bow ? 13 : 2.2, low = p.hp < 28 && t.hp > p.hp, go = low ? -.7 : D > want + 2 ? 1 : D < want - (bow ? 5 : 1.2) ? -.8 : 0, str = (D < 26 ? .75 : .25) * m.side; let x = dx * go - dz * str + ex, z = dz * go + dx * str + ez; const kit = (low || p.hp < 55) && s.kits[0]; if (kit) { const q = Math.hypot(kit.x - p.x, kit.z - p.z) || 1; x = (kit.x - p.x) / q; z = (kit.z - p.z) / q; } const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (s.time < m.idle) x = z = 0;
    let v = 0; if (t.y - p.y > 3.5 || (D > 34 && R() < .1)) { if (!p.fly && p.stam > 45) press('j'); v = p.fly ? 1 : 0; } else if (p.fly) v = p.y - t.y > 1 ? -1 : 0;
    const hit = D < (bow ? 38 : 4.2 + (p.form > 0 ? 1.4 : 0)) && R() < k.hit && s.time > m.idle; s.input(p.slot, { t: 'i', x, z, v, b: (hit ? 1 : 0) | (D > 22 && p.stam > 50 ? 2 : 0), y, p: pit });
    if (p.form <= 0 && p.tf >= 100 && D < 26 && R() < .25) press('t'); else if (p.form > 0 && p.cds[FORM] <= 0 && D < Math.max(9, p.hero.powers[FORM].r) && R() < k.power * 4) press('t');
    if (p.ult >= BAL.ultMax && D < 24 && R() < k.power * 2) { press(5 as 0); return; }
    if (R() < k.power * 4) { const ok = [...FIRST, ...SECOND].filter(i => { const w = p.hero.powers[i]; if (p.cds[i] > 0) return false; if (w.heal && !w.dmg) return p.hp < 60; if (w.heal) return p.hp < 62; if (w.shape === 'nova' || w.follow || w.range <= 1) return D < w.r; return D < w.range * .85 && (w.shape !== 'dash' || D < 18); }); if (ok.length) press(ok[(R() * ok.length) | 0] as 0); }
  }
}
