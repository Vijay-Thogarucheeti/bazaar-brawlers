import { BAL, DT, LANE, Move } from '../../shared/config';
import { A } from '../../shared/protocol';
import { BossEnemy, CombatSystem } from './CombatSystem';
import { EnemyController } from './EnemyController';
import { dist, Hazard, World } from './World';

/** One boss, one health pool, shared by the whole room. */
export class BossController {
  constructor(private w: World, private c: CombatSystem, private ec: EnemyController) {}

  enter() {
    const w = this.w, d = w.def.boss, max = Math.round(d.hp * BAL.bossHp(w.n));
    const b: BossEnemy = {
      id: w.id(), type: d.id, x: w.right - 230, y: 80, z: 320, vz: 0, face: -1, hp: max, max, dmg: d.dmg * BAL.enemyDmg(w.n), speed: d.speed, radius: d.radius, h: d.h, boss: true,
      state: 'intro', t: 3, cd: 1, target: -1, retarget: 0, stun: 0, slow: 0, burn: 0, burnBy: -1, burnTick: 0, kx: 0, anim: A.intro, tx: 0, ty: 0, dead: false,
      shield: 0, shieldMax: 0, gates: 0, last: '', scaledFor: w.n,
    };
    w.enemies.push(b); w.boss = b; this.c.resetBossBudget();
    w.emit('boss', d.id);
  }

  /** Someone joined or left mid-fight: resize the health pool, keep the percentage. */
  rescale() {
    const w = this.w, b = w.boss as BossEnemy | null;
    if (!b || b.scaledFor === w.n) return;
    const f = b.hp / b.max; b.scaledFor = w.n;
    b.max = Math.round(w.def.boss.hp * BAL.bossHp(w.n)); b.hp = b.max * f; b.dmg = w.def.boss.dmg * BAL.enemyDmg(w.n);
  }

  private haz(h: Partial<Hazard> & Pick<Hazard, 'kind' | 'x' | 'y'>, dmg = 1) {
    const b = this.w.boss!;
    this.w.hazards.push({ id: this.w.id(), a: 0, b: 0, t: .8, dur: .3, age: 0, dmg: b.dmg * dmg, hit: new Set(), owner: -1, ...h });
  }

  update() {
    const w = this.w, b = w.boss as BossEnemy | null;
    if (!b || b.dead) return;
    this.rescale();
    const def = w.def.boss, rage = b.gates; // 0, 1, 2
    b.t -= DT; b.slow = Math.max(0, b.slow - DT);
    if (b.state === 'intro') {
      b.z = Math.max(0, b.z - DT * 260);
      if (b.z === 0 && b.anim === A.intro && b.t < 1.7 && b.t + DT >= 1.7) w.emit('slam', Math.round(b.x), Math.round(b.y));
      if (b.t <= 0) { b.state = 'move'; b.t = 1; }
      return;
    }
    const gate = BAL.bossGates[b.gates];
    if (gate !== undefined && b.hp <= b.max * gate + .5) {
      b.gates++; b.state = 'gate'; b.t = 2; b.z = 0; b.stun = 0; b.shield = 0; w.emit('roar', b.id, b.gates);
      this.summon(); this.haz({ kind: 'ring', x: b.x, y: b.y, a: 620, t: .7, dur: 1.3 }, .8);
      return;
    }
    if (b.state === 'gate') { b.anim = A.cast; if (b.t <= 0) { b.state = 'move'; b.t = .6; } return; }
    if (b.stun > 0) { b.stun -= DT; b.anim = A.stun; b.state = 'move'; b.t = Math.max(b.t, .4); return; }

    const p = w.up().sort((x, y) => dist(x.x, x.y, b.x, b.y) - dist(y.x, y.y, b.x, b.y));
    const near = w.decoys[0] ?? p[0];
    if (b.state === 'dash') {
      b.anim = A.attack; b.x += b.face * 900 * DT;
      for (const q of w.up()) if (Math.abs(q.x - b.x) < 60 && Math.abs(q.y - b.y) < 34 && q.z < 90) this.c.hurtPlayer(q, b.dmg * 1.15, b.x);
      if (b.x < w.left + 90 || b.x > w.right - 90 || b.t <= 0) { b.x = Math.max(w.left + 90, Math.min(w.right - 90, b.x)); this.rest(); }
      return;
    }
    if (b.state === 'dashwind') { b.anim = A.wind; if (b.t <= 0) { b.state = 'dash'; b.t = 1.1; w.emit('dash', b.id); } return; }
    if (b.state === 'blink') {
      if (b.t <= 0) {
        const q = p[Math.floor(w.rnd() * p.length)];
        if (q) { b.x = Math.max(w.left + 100, Math.min(w.right - 100, q.x + (w.rnd() < .5 ? -1 : 1) * 130)); b.y = q.y; }
        w.emit('blink', Math.round(b.x), Math.round(b.y));
        this.haz({ kind: 'circle', x: b.x, y: b.y, a: 135, t: .65 }); b.state = 'cast'; b.t = .95;
      }
      return;
    }
    if (b.state === 'cast') { b.anim = b.t > .3 ? A.cast : A.attack; if (b.t <= 0) this.rest(); return; }
    if (!near) { b.anim = A.idle; return; }

    // Walk toward the nearest player between attacks.
    b.face = near.x >= b.x ? 1 : -1;
    const dx = near.x - b.face * 80 - b.x, dy = near.y - b.y, m = Math.hypot(dx, dy), sp = b.speed * (1 + .18 * rage) * (b.slow > 0 ? .75 : 1);
    if (m > 10) { b.x += (dx / m) * sp * DT; b.y += (dy / m) * sp * .7 * DT; b.anim = A.walk; } else b.anim = A.idle;
    b.y = Math.max(LANE.min + 10, Math.min(LANE.max - 5, b.y));
    if (b.t <= 0) {
      const close = near && dist(near.x, near.y, b.x, b.y) < 170;
      const opts = def.moves.filter(([mv]) => mv !== b.last && !(mv === 'burst' && !close) && !(mv === 'shield' && (b.shield > 0 || rage === 0)) && !(mv === 'summon' && w.enemies.length > 2 + w.n));
      let r = w.rnd() * opts.reduce((s, o) => s + o[1], 0);
      const mv = (opts.find(o => (r -= o[1]) <= 0) ?? opts[0])[0];
      b.last = mv; this.cast(mv, b, p.length ? p : []);
    }
  }

  private rest() {
    const b = this.w.boss as BossEnemy, d = this.w.def.boss;
    b.state = 'move'; b.t = d.rest * (1 - .2 * b.gates) * BAL.bossRest(this.w.n);
  }

  private cast(mv: Move, b: BossEnemy, ps: { x: number; y: number }[]) {
    const w = this.w, rage = b.gates, n = w.n;
    b.state = 'cast'; b.t = 1.2; w.emit('cast', b.id, mv);
    const quick = 1 - .12 * rage;
    switch (mv) {
      case 'beam': {
        const t = .95 * quick; b.t = t + .7;
        this.haz({ kind: 'beam', x: b.x, y: b.y, a: b.face, b: 30, t, dur: .6 }, 1.1);
        // Bigger teams face extra lanes, so not everyone can stand on one safe line.
        const extra = Math.min(2, (rage > 0 ? 1 : 0) + (n >= 5 ? 1 : 0));
        for (let i = 0; i < extra; i++) this.haz({ kind: 'beam', x: b.x, y: (b.y + 62 * (i ? 2 : 1)) % (LANE.max + 1), a: i ? -b.face : b.face, b: 24, t: t + .35 * (i + 1), dur: .5 });
        break;
      }
      case 'ring': { const k = 1 + (rage > 1 ? 1 : 0); for (let i = 0; i < k; i++) this.haz({ kind: 'ring', x: b.x, y: b.y, a: 720, t: .8 * quick + i * .75, dur: 1.5 }); b.t = 1.1 + k * .5; break; }
      case 'burst': this.haz({ kind: 'circle', x: b.x, y: b.y, a: 165 + 12 * rage, t: .8 * quick }, 1.25); break;
      case 'dash': {
        const q = ps[Math.floor(w.rnd() * ps.length)]; if (q) { b.y = q.y; b.face = q.x >= b.x ? 1 : -1; }
        b.state = 'dashwind'; b.t = .75 * quick; this.haz({ kind: 'lane', x: b.x, y: b.y, a: b.face, b: 34, t: b.t, dur: .1 }); break;
      }
      case 'rain': {
        const count = 3 + rage + Math.ceil(n * 1.2); b.t = 1.6;
        for (let i = 0; i < count; i++) { const q = ps[i]; this.haz({ kind: 'circle', x: Math.round(q ? q.x : w.range(w.left + 60, w.right - 60)), y: Math.round(q ? q.y : w.randLane()), a: 74, t: .95 * quick + (i % 4) * .16 }); }
        break;
      }
      case 'volley': {
        const waves = 2 + rage; b.t = .5 + waves * .3;
        for (let k = 0; k < waves; k++) w.after(.45 + k * .3, () => {
          if (b.dead || b.state === 'gate') return;
          const q = w.up()[Math.floor(w.rnd() * w.up().length)]; if (!q) return;
          const a = Math.atan2(q.y - b.y, q.x - b.x), c = 3 + Math.floor(n / 3);
          for (let i = 0; i < c; i++) { const an = a + (i - (c - 1) / 2) * .17; w.shots.push({ id: w.id(), kind: 'needle', x: b.x, y: b.y, z: 60, vx: Math.cos(an) * 340, vy: Math.sin(an) * 340, dmg: b.dmg * .75, ttl: 3, owner: -1, pierce: 1, hit: new Set(), homing: false, slow: 0 }); }
          w.emit('eshot', b.id);
        });
        break;
      }
      case 'summon': this.summon(); break;
      case 'shield': b.shield = b.shieldMax = Math.round(b.max * .055); b.t = .8; w.emit('shield', b.id); break;
      case 'blink': b.state = 'blink'; b.t = .55; w.emit('blink', Math.round(b.x), Math.round(b.y)); break;
    }
  }

  private summon() {
    const w = this.w, m = w.def.boss.minions, count = Math.round(1 + w.n * .65);
    for (let i = 0; i < count; i++) w.after(.3 + i * .15, () => { if (w.boss && !w.boss.dead && w.enemies.length < BAL.maxAlive(w.n) + 2) this.ec.spawn(m[i % m.length]); });
  }
}
