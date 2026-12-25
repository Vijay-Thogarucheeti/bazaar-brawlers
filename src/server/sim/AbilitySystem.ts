import { BAL, DT } from '../../shared/config';
import { A } from '../../shared/protocol';
import { CombatSystem } from './CombatSystem';
import { dist, Player, World } from './World';

/** Basic attacks and the ten special moves. */
export class AbilitySystem {
  constructor(private w: World, private c: CombatSystem) {}

  shot(p: Player, kind: string, vx: number, vy: number, dmg: number, o: Partial<{ pierce: number; homing: boolean; slow: number; ttl: number }> = {}) {
    this.w.shots.push({ id: this.w.id(), kind, x: p.x + p.face * 26, y: p.y, z: 42 + p.z, vx, vy, dmg, ttl: o.ttl ?? p.hero.range / Math.hypot(vx, vy), owner: p.slot, pierce: o.pierce ?? 1, hit: new Set(), homing: !!o.homing, slow: o.slow ?? 0 });
  }

  basic(p: Player) {
    const w = this.w, h = p.hero;
    p.atkCd = h.cd; p.anim = A.attack; p.animT = Math.min(.3, h.cd);
    w.emit('atk', p.slot);
    w.after(.09, () => {
      if (p.ko || !p.on) return;
      if (h.ranged) {
        const f = p.face;
        if (h.id === 'patang') this.shot(p, 'kite', f * 620, 0, h.dmg);
        else if (h.id === 'nectar') this.shot(p, 'bee', f * 470, 0, h.dmg, { homing: true });
        else if (h.id === 'kanch') this.shot(p, 'shard', f * 640, 0, h.dmg, { pierce: 2 });
        else this.shot(p, 'seed', f * 520, 0, h.dmg);
        return;
      }
      const moving = Math.hypot(p.mx, p.my) > .3;
      const dmg = h.dmg * (h.id === 'tuk' && moving ? 1.2 : 1);
      const targets = this.c.front(p, h.range, h.id === 'saffron' ? 54 : 40).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).slice(0, h.id === 'saffron' ? 5 : 2);
      for (const e of targets) {
        this.c.hitEnemy(e, dmg, p, { kb: h.dmg > 12 ? 170 : 90, from: p.x });
        w.emit('spark', Math.round((e.x + p.x + p.face * 30) / 2), Math.round(e.y), 'hit');
      }
    });
  }

  special(p: Player) {
    const w = this.w, c = this.c, f = p.face;
    p.specCd = BAL.specialCd; p.anim = A.special; p.animT = .55; p.atkCd = Math.max(p.atkCd, .4);
    w.emit('spec', p.slot, p.hero.id, Math.round(p.x), Math.round(p.y), f);
    const near = (r: number) => c.near(p.x, p.y, r);
    const go = (t: number, fn: () => void) => w.after(t, () => { if (!p.ko && p.on) fn(); });
    switch (p.hero.id) {
      case 'saffron': go(.15, () => near(140).forEach(e => c.hitEnemy(e, 26, p, { burn: 2.2, kb: 120, from: p.x }))); break;
      case 'dhola': go(.2, () => near(165).forEach(e => c.hitEnemy(e, 32, p, { stun: 1.1, kb: 430, from: p.x }))); break;
      case 'patang': go(.14, () => c.front(p, 620, 34).forEach(e => c.hitEnemy(e, 38, p, { kb: 150, from: p.x }))); break;
      case 'nectar': go(.1, () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; this.shot(p, 'bee', Math.cos(a) * 400, Math.sin(a) * 170, 9, { homing: true, slow: 1.6, ttl: 1.8 }); } }); break;
      case 'kanch': go(.12, () => { for (let i = -4; i <= 4; i++) this.shot(p, 'shard', f * 600, i * 52, 10, { pierce: 2, ttl: .5 }); }); break;
      case 'tick': w.hazards.push({ id: w.id(), kind: 'slow', x: p.x + f * 70, y: p.y, a: 145, b: 0, t: .1, dur: 2.7, age: 0, dmg: 8.5, hit: new Set(), owner: p.slot }); break;
      case 'marigold': go(.15, () => {
        near(150).forEach(e => c.hitEnemy(e, 30, p, { kb: 130, from: p.x }));
        for (const q of w.up()) if (dist(p.x, p.y, q.x, q.y) < 190 && q.hp < BAL.playerHp) { q.hp = Math.min(BAL.playerHp, q.hp + 6); w.emit('heal', q.slot, 6); }
      }); break;
      case 'brine':
        go(.1, () => near(250).forEach(e => { if (!e.boss) { e.kx = (p.x + f * 40 - e.x) * 4.2; e.y += (p.y - e.y) * .7; e.stun = Math.max(e.stun, .6); } }));
        go(.42, () => near(125).forEach(e => c.hitEnemy(e, 34, p, { kb: 60, stun: .5, from: p.x }))); break;
      case 'pip': {
        const d = { id: w.id(), x: p.x + f * 30, y: p.y, t: 2.4, owner: p.slot };
        w.decoys.push(d); p.inv = Math.max(p.inv, .5); break;
      }
      case 'tuk': p.dash = .5; p.dashHit = new Set(); break;
    }
  }

  update() {
    const w = this.w;
    for (const p of w.players) {
      if (p.dash > 0) {
        p.dash -= DT;
        p.x = Math.max(w.left + 24, Math.min(w.right - 24, p.x + p.face * 760 * DT));
        for (const e of this.c.near(p.x, p.y, 48)) if (!p.dashHit.has(e.id)) { p.dashHit.add(e.id); this.c.hitEnemy(e, 36, p, { kb: 320, stun: .5, from: p.x - p.face * 40 }); }
        if (p.dash <= 0) p.inv = Math.max(p.inv, .25);
      }
    }
    for (const d of w.decoys) {
      d.t -= DT;
      if (d.t <= 0) { this.c.near(d.x, d.y, 145).forEach(e => this.c.hitEnemy(e, 36, w.bySlot(d.owner), { kb: 260, from: d.x })); w.emit('pop', Math.round(d.x), Math.round(d.y)); }
    }
    w.decoys = w.decoys.filter(d => d.t > 0);
  }
}
