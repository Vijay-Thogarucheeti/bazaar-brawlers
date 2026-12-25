import { BAL, DT, LEVELS, ZONE_W } from '../../shared/config';
import { A } from '../../shared/protocol';
import { BossController } from './BossController';
import { EnemyController } from './EnemyController';
import { HealthSystem } from './HealthSystem';
import { World } from './World';

export type Outcome = null | 'clear' | 'defeat';
/** Wave order, scrolling between arenas, boss entrance, win and lose. */
export class LevelManager {
  wave = 0; mode: 'wait' | 'wave' | 'go' | 'boss' | 'done' = 'wait';
  private queue: string[] = []; private t = 0; private drip = 0;
  constructor(private w: World, private ec: EnemyController, private bc: BossController, private hs: HealthSystem) {}

  load(level: number) {
    const w = this.w;
    w.level = level; w.clearField(); w.left = 0; w.right = ZONE_W;
    this.wave = 0; this.mode = 'wait'; this.t = 2.2; this.queue = []; this.hs.reset();
    w.players.forEach((p, i) => this.refresh(p, 120 + (i % 5) * 62, 40 + Math.floor(i / 5) * 80));
    w.emit('level', level);
  }
  /** Full health and ready special, used at the start of every level. */
  private refresh(p: World['players'][0], x: number, y: number) {
    Object.assign(p, { x, y, z: 0, vz: 0, hp: BAL.playerHp, ko: false, specCd: 0, atkCd: 0, inv: 2, stun: 0, dash: 0, reviveT: 0, face: 1, anim: A.idle, animT: 0 });
  }
  get remaining() { return this.queue.length + this.w.enemies.filter(e => !e.boss).length; }

  private startWave() {
    const w = this.w, def = LEVELS[w.level].waves[this.wave], k = BAL.enemyCount(w.n);
    this.queue = Object.entries(def).flatMap(([type, c]) => Array(Math.max(1, Math.round(c * k))).fill(type));
    for (let i = this.queue.length - 1; i > 0; i--) { const j = Math.floor(w.rnd() * (i + 1)); [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; }
    this.mode = 'wave'; this.drip = 0; w.emit('wave', this.wave + 1);
  }

  update(): Outcome {
    const w = this.w;
    if (this.mode === 'done') return null;
    if (w.players.some(p => p.on) && w.up().length === 0) { this.t = 0; this.mode = 'done'; return 'defeat'; }
    if (this.mode === 'wait') { this.t -= DT; if (this.t <= 0) this.startWave(); return null; }
    if (this.mode === 'wave') {
      this.drip -= DT;
      if (this.queue.length && this.drip <= 0 && w.enemies.length < BAL.maxAlive(w.n)) { this.ec.spawn(this.queue.pop()!); this.drip = .55 / (1 + .15 * (w.n - 1)); }
      if (!this.remaining) { this.mode = 'go'; w.right = (this.wave + 2) * ZONE_W; w.emit('go'); }
      return null;
    }
    if (this.mode === 'go') {
      const edge = (this.wave + 1) * ZONE_W;
      if (w.up().some(p => p.x > edge + 170)) {
        this.wave++; w.left = edge; w.right = edge + ZONE_W;
        // Nobody gets left behind: stragglers are brought to the edge of the new arena.
        for (const p of w.players) if (p.x < edge + 40) p.x = edge + 40 + p.slot * 12;
        if (this.wave < 3) this.startWave(); else { this.mode = 'boss'; this.bc.enter(); }
      }
      return null;
    }
    if (!w.boss || w.boss.dead) {
      for (const e of w.enemies) if (!e.boss) { e.dead = true; w.emit('die', e.id, e.type, Math.round(e.x), Math.round(e.y), 0); }
      w.shots = []; w.hazards = []; this.mode = 'done';
      for (const p of w.players) { this.refresh(p, p.x, p.y); if (p.on) p.anim = A.cheer; }
      return 'clear';
    }
    return null;
  }
}
