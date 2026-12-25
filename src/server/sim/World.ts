import { BAL, DT, HeroDef, LEVELS, LANE, ZONE_W } from '../../shared/config';
import type { Mover } from '../../shared/movement';
import { A, GameEvent } from '../../shared/protocol';

export interface Stats { dmg: number; kills: number; kos: number; revives: number; kits: number }
export const newStats = (): Stats => ({ dmg: 0, kills: 0, kos: 0, revives: 0, kits: 0 });
export interface Player extends Mover {
  slot: number; hero: HeroDef; hp: number; ko: boolean; on: boolean; face: number;
  mx: number; my: number; atk: boolean; rev: boolean; wantJump: boolean; wantSpec: number;
  atkCd: number; specCd: number; inv: number; stun: number; dash: number; dashHit: Set<number>;
  anim: number; animT: number; reviveT: number; stats: Stats;
}
export interface Enemy {
  id: number; type: string; x: number; y: number; z: number; vz: number; face: number;
  hp: number; max: number; dmg: number; speed: number; radius: number; h: number; boss: boolean;
  state: string; t: number; cd: number; target: number; retarget: number;
  stun: number; slow: number; burn: number; burnBy: number; burnTick: number; kx: number; anim: number;
  tx: number; ty: number; dead: boolean;
}
export interface Shot { id: number; kind: string; x: number; y: number; z: number; vx: number; vy: number; dmg: number; ttl: number; owner: number; pierce: number; hit: Set<number>; homing: boolean; slow: number }
export interface Hazard { id: number; kind: 'circle' | 'beam' | 'ring' | 'lane' | 'slow'; x: number; y: number; a: number; b: number; t: number; dur: number; age: number; dmg: number; hit: Set<number>; owner: number }
export interface Kit { id: number; x: number; y: number; ttl: number }
export interface Decoy { id: number; x: number; y: number; t: number; owner: number }

/** All live game data for one room. Systems read and change this; nothing here knows about networking. */
export class World {
  tick = 0; level = 0; left = 0; right = ZONE_W;
  players: Player[] = []; enemies: Enemy[] = []; shots: Shot[] = []; hazards: Hazard[] = []; kits: Kit[] = []; decoys: Decoy[] = [];
  boss: Enemy | null = null;
  events: GameEvent[] = [];
  totalKills = 0; time = 0;
  private nextId = 1;
  private jobs: { at: number; f: () => void }[] = [];
  constructor(public rnd: () => number = Math.random) {}

  id() { return this.nextId++; }
  emit(...e: GameEvent) { this.events.push(e); }
  after(sec: number, f: () => void) { this.jobs.push({ at: this.time + sec, f }); }
  runJobs() {
    this.time += DT; this.tick++;
    const due = this.jobs.filter(j => j.at <= this.time);
    if (due.length) { this.jobs = this.jobs.filter(j => j.at > this.time); due.forEach(j => j.f()); }
  }
  clearField() { this.enemies = []; this.shots = []; this.hazards = []; this.kits = []; this.decoys = []; this.boss = null; this.jobs = []; }
  /** Connected players: the number all scaling uses. */
  get n() { return Math.max(1, this.players.filter(p => p.on).length); }
  up() { return this.players.filter(p => p.on && !p.ko); }
  bySlot(s: number) { return this.players.find(p => p.slot === s); }
  get def() { return LEVELS[this.level]; }
  range(a: number, b: number) { return a + this.rnd() * (b - a); }
  randLane() { return this.range(LANE.min + 8, LANE.max - 8); }
}
/** Distance on the floor. Depth counts for more because the street is drawn foreshortened. */
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, (ay - by) * 1.5);
export const newPlayer = (slot: number, hero: HeroDef, x: number, y: number): Player => ({
  slot, hero, x, y, z: 0, vz: 0, runT: 0, hp: BAL.playerHp, ko: false, on: true, face: 1, mx: 0, my: 0, atk: false, rev: false,
  wantJump: false, wantSpec: 0, atkCd: 0, specCd: 0, inv: 2, stun: 0, dash: 0, dashHit: new Set(), anim: A.idle, animT: 0, reviveT: 0, stats: newStats(),
});
