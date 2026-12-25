import { BAL, DT, ENEMIES, heroOf, LEVELS } from '../../shared/config';
import { Snap } from '../../shared/protocol';
import { AbilitySystem } from './AbilitySystem';
import { BossController } from './BossController';
import { BossEnemy, CombatSystem } from './CombatSystem';
import { EnemyController } from './EnemyController';
import { HealthSystem } from './HealthSystem';
import { LevelManager, Outcome } from './LevelManager';
import { PlayerController } from './PlayerController';
import { newPlayer, World } from './World';

const R = Math.round;
/** Ties the systems together. Plain TypeScript: runs in a Durable Object, in the browser for solo practice, and in tests. */
export class Simulation {
  world: World; combat: CombatSystem; abilities: AbilitySystem; players: PlayerController; enemies: EnemyController; boss: BossController; health: HealthSystem; levels: LevelManager;
  constructor(rnd?: () => number) {
    const w = (this.world = new World(rnd));
    this.combat = new CombatSystem(w); this.abilities = new AbilitySystem(w, this.combat); this.players = new PlayerController(w, this.abilities);
    this.enemies = new EnemyController(w, this.combat); this.boss = new BossController(w, this.combat, this.enemies);
    this.health = new HealthSystem(w); this.levels = new LevelManager(w, this.enemies, this.boss, this.health);
  }
  addPlayer(slot: number, hero: string) {
    const w = this.world, friend = w.up()[0];
    const p = newPlayer(slot, heroOf(hero), friend ? friend.x : w.left + 120, friend ? friend.y : 80);
    w.players.push(p); w.players.sort((a, b) => a.slot - b.slot);
    return p;
  }
  removePlayer(slot: number) { this.world.players = this.world.players.filter(p => p.slot !== slot); }
  setConnected(slot: number, on: boolean) {
    const p = this.world.bySlot(slot); if (!p || p.on === on) return;
    p.on = on; p.mx = p.my = 0; p.atk = p.rev = false;
    if (on) { p.inv = 2; const f = this.world.up().find(q => q !== p); if (f) { p.x = f.x; p.y = f.y; } p.x = Math.max(this.world.left + 30, Math.min(this.world.right - 30, p.x)); }
  }
  step(): Outcome {
    this.world.runJobs();
    this.players.update(); this.abilities.update(); this.enemies.update(); this.boss.update(); this.combat.update();
    this.health.update(this.levels.mode === 'wave' || this.levels.mode === 'boss');
    return this.levels.update();
  }
  snapshot(): Snap {
    const w = this.world, b = w.boss as BossEnemy | null;
    const ev = w.events; w.events = [];
    return {
      t: 's', k: w.tick, lv: w.level, b: [w.left, w.right], go: this.levels.mode === 'go' ? 1 : 0, left: this.levels.remaining, wave: this.levels.wave,
      p: w.players.filter(p => p.on).map(p => [p.slot, R(p.x), R(p.y), R(p.z), p.face, p.anim, R(p.hp), Math.ceil(p.specCd * 10), (p.inv > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.dash > 0 ? 4 : 0), R(p.reviveT * 100)]),
      e: w.enemies.filter(e => !e.boss).map(e => [e.id, e.type, R(e.x), R(e.y), R(e.z), e.face, e.anim, Math.ceil((e.hp / e.max) * 100), (e.slow > 0 ? 1 : 0) | (e.burn > 0 ? 2 : 0) | (e.stun > 0 ? 4 : 0)]),
      q: w.shots.map(s => [s.id, s.kind, R(s.x), R(s.y), R(s.z), R(Math.atan2(s.vy, s.vx) * 100) / 100]),
      h: [...w.hazards.map(h => [h.id, h.kind, R(h.x), R(h.y), h.a, h.b, R(Math.max(0, h.t) * 100), R((h.age / h.dur) * 100)] as Snap['h'][0]), ...w.decoys.map(d => [d.id, 'decoy', R(d.x), R(d.y), 0, 0, R(d.t * 100), 0] as Snap['h'][0])],
      kits: w.kits.map(k => [k.id, k.x, k.y, R(k.ttl * 10)]),
      boss: b && !b.dead ? { id: b.id, k: b.type, x: R(b.x), y: R(b.y), z: R(b.z), f: b.face, a: b.state === 'blink' ? 99 : b.anim, hp: Math.ceil(b.hp), max: b.max, sh: b.shieldMax ? R((b.shield / b.shieldMax) * 100) : 0, inv: b.state === 'gate' || b.state === 'intro' ? 1 : 0 } : null,
      ev,
    };
  }
}
export { BAL, DT, ENEMIES, LEVELS };
