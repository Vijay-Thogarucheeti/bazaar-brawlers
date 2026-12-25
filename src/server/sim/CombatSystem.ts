import { BAL, DT } from '../../shared/config';
import { A } from '../../shared/protocol';
import { dist, Enemy, Player, World } from './World';

export interface HitOpts { kb?: number; stun?: number; slow?: number; burn?: number; crit?: boolean; from?: number }

/** The only place where health goes down. */
export class CombatSystem {
  private lossBudget = 0; // boss damage allowance
  constructor(private w: World) {}

  update() {
    const w = this.w, b = w.boss;
    if (b) this.lossBudget = Math.min(b.max * BAL.bossMaxLossPerSec * 1.5, this.lossBudget + b.max * BAL.bossMaxLossPerSec * DT);
    for (const e of w.enemies) {
      if (e.burn > 0) {
        e.burn -= DT; e.burnTick -= DT;
        if (e.burnTick <= 0) { e.burnTick = 0.5; this.hitEnemy(e, 4, w.bySlot(e.burnBy), {}); }
      }
    }
    this.moveShots(); this.runHazards();
    w.enemies = w.enemies.filter(e => !e.dead);
  }

  /** Enemies whose body is within r of a point. */
  near(x: number, y: number, r: number) { return this.w.enemies.filter(e => !e.dead && dist(x, y, e.x, e.y) <= r + e.radius * .8); }
  /** Enemies in front of a player. */
  front(p: Player, range: number, lane = 42) {
    return this.w.enemies.filter(e => !e.dead && e.z < 95 && Math.abs(e.y - p.y) < lane + (e.boss ? 38 : 0) &&
      (e.x - p.x) * p.face > -e.radius - 6 && (e.x - p.x) * p.face < range + e.radius * .6);
  }

  hitEnemy(e: Enemy, dmg: number, by: Player | undefined, o: HitOpts = {}) {
    const w = this.w;
    if (e.dead) return 0;
    if (e.boss) {
      if (e.state === 'intro' || e.state === 'gate' || e.state === 'blink') { w.emit('block', e.id); return 0; }
      const shield = (e as BossEnemy).shield ?? 0;
      if (shield > 0) {
        const s = Math.min(shield, dmg); (e as BossEnemy).shield = shield - s;
        w.emit('dmg', e.id, Math.round(s), 2, by?.slot ?? -1);
        if (shield - s <= 0) { e.stun = 2.2; w.emit('shieldbreak', e.id); }
        if (by) by.stats.dmg += s;
        return s;
      }
      dmg = Math.min(dmg, this.lossBudget);
      // Health stops at each gate so the boss always gets its next phase.
      const gate = BAL.bossGates[(e as BossEnemy).gates];
      if (gate !== undefined) dmg = Math.min(dmg, Math.max(0, e.hp - e.max * gate));
      if (dmg <= 0.01) return 0;
      this.lossBudget -= dmg;
    }
    dmg = Math.min(dmg, e.hp);
    e.hp -= dmg;
    if (by) by.stats.dmg += dmg;
    w.emit('dmg', e.id, Math.max(1, Math.round(dmg)), o.crit ? 1 : 0, by?.slot ?? -1);
    if (o.slow) e.slow = Math.max(e.slow, o.slow);
    if (o.burn) { e.burn = o.burn; e.burnBy = by?.slot ?? -1; e.burnTick = .5; }
    if (!e.boss) {
      if (o.kb) e.kx = Math.sign(e.x - (o.from ?? by?.x ?? e.x) || 1) * o.kb;
      const flinch = o.stun ?? (e.radius < 35 && dmg > 5 ? .22 : 0);
      if (flinch) { e.stun = Math.max(e.stun, flinch); if (e.state === 'wind') { e.state = 'walk'; e.cd = Math.max(e.cd, .5); } }
    }
    if (e.hp <= 0.01) {
      e.hp = 0; e.dead = true; w.totalKills++;
      if (by) by.stats.kills++;
      w.emit(e.boss ? 'bossdead' : 'die', e.id, e.type, Math.round(e.x), Math.round(e.y), Math.round(e.z));
    }
    return dmg;
  }

  hurtPlayer(p: Player, dmg: number, fromX: number) {
    const w = this.w;
    if (!p.on || p.ko || p.inv > 0 || p.dash > 0) return false;
    dmg = Math.max(1, Math.round(dmg * p.hero.taken));
    p.hp = Math.max(0, p.hp - dmg); p.inv = BAL.hurtInvuln; p.stun = .18; p.reviveT = 0;
    p.anim = A.hurt; p.animT = .28;
    p.x = Math.max(w.left + 24, Math.min(w.right - 24, p.x + (p.x >= fromX ? 1 : -1) * 14));
    w.emit('hurt', p.slot, dmg);
    if (p.hp <= 0) { p.ko = true; p.reviveT = 0; p.stats.kos++; p.anim = A.ko; w.emit('ko', p.slot); }
    return true;
  }

  private moveShots() {
    const w = this.w;
    for (const s of w.shots) {
      s.ttl -= DT;
      if (s.homing) {
        let best: Enemy | null = null, bd = 260;
        for (const e of w.enemies) { const d = dist(s.x, s.y, e.x, e.y); if (!e.dead && !s.hit.has(e.id) && d < bd) { bd = d; best = e; } }
        if (best) {
          const sp = Math.hypot(s.vx, s.vy), a = Math.atan2(best.y - s.y, best.x - s.x);
          s.vx += (Math.cos(a) * sp - s.vx) * .16; s.vy += (Math.sin(a) * sp - s.vy) * .16;
        }
      }
      s.x += s.vx * DT; s.y += s.vy * DT;
      if (s.owner >= 0) {
        const p = w.bySlot(s.owner);
        for (const e of w.enemies) {
          if (s.ttl <= 0) break;
          if (e.dead || s.hit.has(e.id) || Math.abs(e.y - s.y) > 26 + (e.boss ? 34 : 0) || Math.abs(e.x - s.x) > e.radius + 10) continue;
          s.hit.add(e.id);
          const crit = s.kind === 'shard' && w.rnd() < .2;
          this.hitEnemy(e, s.dmg * (crit ? 2 : 1), p, { crit, kb: 60, from: s.x - s.vx, slow: s.slow });
          w.emit('spark', Math.round(s.x), Math.round(s.y), s.kind);
          if (--s.pierce <= 0) s.ttl = 0;
        }
      } else {
        for (const p of w.up()) {
          if (Math.abs(p.y - s.y) > 20 * p.hero.size || Math.abs(p.x - s.x) > 22 * p.hero.size || p.z > 55) continue;
          if (this.hurtPlayer(p, s.dmg, s.x - s.vx)) { s.ttl = 0; w.emit('spark', Math.round(s.x), Math.round(s.y), s.kind); break; }
        }
      }
      if (s.x < w.left - 80 || s.x > w.right + 80 || s.y < -30 || s.y > 200) s.ttl = 0;
    }
    w.shots = w.shots.filter(s => s.ttl > 0);
  }

  private runHazards() {
    const w = this.w;
    for (const h of w.hazards) {
      if (h.t > 0) { h.t -= DT; if (h.t <= 0) w.emit('boom', h.kind, Math.round(h.x), Math.round(h.y), h.a); continue; }
      h.age += DT;
      if (h.kind === 'slow') {
        const p = w.bySlot(h.owner);
        for (const e of this.near(h.x, h.y, h.a)) e.slow = Math.max(e.slow, .3);
        if (Math.floor(h.age / .5) > Math.floor((h.age - DT) / .5)) for (const e of this.near(h.x, h.y, h.a)) this.hitEnemy(e, h.dmg, p);
        continue;
      }
      if (h.kind === 'lane') continue;
      for (const p of w.up()) {
        if (h.hit.has(p.slot)) continue;
        const d = dist(h.x, h.y, p.x, p.y), sz = p.hero.size;
        let hit = false;
        if (h.kind === 'circle') hit = d < h.a - 12 + 12 * sz && p.z < 130;
        else if (h.kind === 'beam') hit = (p.x - h.x) * h.a > -20 && Math.abs(p.y - h.y) < h.b * (.6 + .4 * sz) && p.z < 110;
        else if (h.kind === 'ring') hit = Math.abs(d - h.a * (h.age / h.dur)) < 24 && p.z < 22; // jump over it
        if (hit) { h.hit.add(p.slot); this.hurtPlayer(p, h.dmg, h.x); }
      }
    }
    w.hazards = w.hazards.filter(h => h.t > 0 || h.age < h.dur);
  }
  resetBossBudget() { this.lossBudget = 0; }
}
export interface BossEnemy extends Enemy { shield: number; shieldMax: number; gates: number; last: string; scaledFor: number }
