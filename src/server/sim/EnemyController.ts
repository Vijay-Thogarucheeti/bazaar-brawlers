import { BAL, DT, ENEMIES, LANE } from '../../shared/config';
import { A } from '../../shared/protocol';
import { CombatSystem } from './CombatSystem';
import { dist, Enemy, World } from './World';

/** Spawning and behaviour of ordinary enemies. */
export class EnemyController {
  constructor(private w: World, private c: CombatSystem) {}

  spawn(type: string, x?: number, y?: number) {
    const w = this.w, d = ENEMIES[type], n = w.n;
    const fromRight = w.rnd() < .68;
    const e: Enemy = {
      id: w.id(), type, x: x ?? (fromRight ? w.right + 50 : w.left - 50), y: y ?? w.randLane(), z: d.hover ?? 0, vz: 0, face: -1,
      hp: d.hp * BAL.enemyHp(n), max: d.hp * BAL.enemyHp(n), dmg: d.dmg * BAL.enemyDmg(n), speed: d.speed * w.range(.9, 1.1), radius: d.radius, h: d.h, boss: false,
      state: 'walk', t: 0, cd: w.range(.4, 1.4), target: -1, retarget: 0, stun: 0, slow: 0, burn: 0, burnBy: -1, burnTick: 0, kx: 0, anim: A.walk, tx: 0, ty: 0, dead: false,
    };
    w.enemies.push(e);
    return e;
  }

  /** A decoy wins; otherwise the nearest player, but spread out when several enemies want the same one. */
  private aim(e: Enemy) {
    const w = this.w;
    const d = w.decoys.find(d => dist(d.x, d.y, e.x, e.y) < 420);
    if (d) return { x: d.x, y: d.y };
    e.retarget -= DT;
    let p = w.bySlot(e.target);
    if (!p || p.ko || !p.on || e.retarget <= 0) {
      e.retarget = w.range(1.2, 2.4);
      const crowd = new Map<number, number>();
      for (const o of w.enemies) if (o !== e) crowd.set(o.target, (crowd.get(o.target) ?? 0) + 1);
      p = w.up().sort((a, b) => dist(a.x, a.y, e.x, e.y) + 80 * (crowd.get(a.slot) ?? 0) - dist(b.x, b.y, e.x, e.y) - 80 * (crowd.get(b.slot) ?? 0))[0];
      e.target = p?.slot ?? -1;
    }
    return p;
  }

  update() {
    const w = this.w;
    for (const e of w.enemies) {
      if (e.boss || e.dead) continue;
      const d = ENEMIES[e.type];
      e.cd -= DT; e.slow = Math.max(0, e.slow - DT);
      if (e.kx) { e.x += e.kx * DT; e.kx *= .86; if (Math.abs(e.kx) < 8) e.kx = 0; e.x = Math.max(w.left - 60, Math.min(w.right + 60, e.x)); }
      if (e.state === 'leap') { this.leap(e); continue; }
      if (e.stun > 0) { e.stun -= DT; e.anim = A.stun; continue; }
      const sp = e.speed * (e.slow > 0 ? .4 : 1), t = this.aim(e);
      if (!t) { e.anim = A.idle; continue; }
      if (e.state === 'wind') {
        e.t -= DT * (e.slow > 0 ? .5 : 1); e.anim = A.wind;
        if (e.t <= 0) this.strike(e, t);
        continue;
      }
      if (e.state === 'recover') { e.t -= DT; e.anim = A.attack; if (e.t <= 0) e.state = 'walk'; continue; }
      const dx = t.x - e.x, dy = t.y - e.y, ax = Math.abs(dx);
      e.face = dx >= 0 ? 1 : -1;
      const inArena = e.x > w.left + 10 && e.x < w.right - 10;
      const reach = d.brain === 'melee' || d.brain === 'heavy' ? ax < d.range && Math.abs(dy) < 24
        : d.brain === 'ranged' ? ax < d.range && ax > 60 && Math.abs(dy) < 18 : ax < d.range && Math.abs(dy) < 70;
      if (reach && e.cd <= 0 && inArena) { e.state = 'wind'; e.t = d.wind; e.tx = t.x; e.ty = t.y; w.emit('tell', e.id); continue; }
      let gx = t.x, gy = t.y;
      if (d.brain === 'ranged') { const keep = d.range * .72; gx = t.x - e.face * keep; if (gx < w.left + 40) gx = w.left + 40 ; if (gx > w.right - 40) gx = w.right - 40; }
      else gx = t.x - e.face * d.range * .7;
      const mx = gx - e.x, my = gy - e.y, m = Math.hypot(mx, my);
      if (m > 6) { e.x += (mx / m) * sp * DT; e.y += (my / m) * sp * .75 * DT; e.anim = A.walk; } else e.anim = A.idle;
    }
    this.spread();
  }

  private strike(e: Enemy, t: { x: number; y: number }) {
    const w = this.w, d = ENEMIES[e.type];
    e.state = 'recover'; e.t = .28; e.cd = d.cd * w.range(.85, 1.25);
    if (d.brain === 'ranged') {
      const a = Math.atan2((t.y - e.y), t.x - e.x), sp = 270;
      w.shots.push({ id: w.id(), kind: e.type === 'puffer' ? 'spit' : e.type === 'moth' ? 'ticket' : 'needle', x: e.x + e.face * 22, y: e.y, z: 40, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: e.dmg, ttl: 2.4, owner: -1, pierce: 1, hit: new Set(), homing: false, slow: 0 });
      w.emit('eshot', e.id);
    } else if (d.brain === 'leaper') {
      e.state = 'leap'; e.t = .5; e.vz = (e.tx - e.x) / .5; e.kx = 0; // vz reused as leap speed
    } else if (d.brain === 'heavy') {
      w.hazards.push({ id: w.id(), kind: 'circle', x: e.x + e.face * 52, y: e.y, a: 78, b: 0, t: .01, dur: .2, age: 0, dmg: e.dmg, hit: new Set(), owner: -1 });
    } else {
      for (const p of w.up()) if (Math.abs(p.y - e.y) < 28 * p.hero.size && (p.x - e.x) * e.face > -14 && (p.x - e.x) * e.face < (d.range + 14) * (.5 + .5 * p.hero.size) && p.z < 62) this.c.hurtPlayer(p, e.dmg, e.x);
    }
  }

  private leap(e: Enemy) {
    const w = this.w;
    e.t -= DT; e.x += e.vz * DT; e.y += (e.ty - e.y) * .12; e.z = Math.max(0, Math.sin((1 - e.t / .5) * Math.PI) * 90); e.anim = A.attack;
    if (e.t <= 0) {
      e.z = 0; e.vz = 0; e.state = 'recover'; e.t = .45; w.emit('spark', Math.round(e.x), Math.round(e.y), 'soot');
      for (const p of w.up()) if (dist(p.x, p.y, e.x, e.y) < 52 * p.hero.size && p.z < 50) this.c.hurtPlayer(p, e.dmg, e.x);
    }
  }

  /** Enemies push each other apart so a crowd reads as a crowd. */
  private spread() {
    const es = this.w.enemies;
    for (let i = 0; i < es.length; i++) {
      const a = es[i];
      for (let j = i + 1; j < es.length; j++) {
        const b = es[j]; if (a.boss || b.boss) continue;
        const dx = b.x - a.x, dy = (b.y - a.y) * 1.6, r = (a.radius + b.radius) * .8, d2 = dx * dx + dy * dy;
        if (d2 < r * r) { const d = Math.sqrt(d2) || 1, k = ((r - d) / d) * .1; a.x -= dx * k; b.x += dx * k; a.y -= (dy + .5) * k; b.y += (dy + .5) * k; }
      }
      if (!a.boss) a.y = Math.max(LANE.min, Math.min(LANE.max, a.y));
    }
  }
}
