import { pickAim } from '../shared/aim';
import { BAL, BossDef, BOW, DT, FIN, FOES, FORM, FORM_HIT, FORM_SEC, FORM_SIZE, FORM_TIME, GIANT, GIANT_TIME, Hero, HEROES, heroOf, LEVELS, Move, Power, POWERS, PVP, shotKind, SLAM, STYLE, ULT } from '../shared/data';
import { Body, H, Input, jumpBody, stepBody } from '../shared/move';
import { ClientMsg, Ev, MOVES, Q, Snap } from '../shared/net';
import { Boxes, boxesNear, city, cityCopy, collide, cutTo, storeys, topOf, PLAZA, sight } from '../shared/world';

export interface Stats { dmg: number; kills: number; kos: number; revives: number; kits: number }
export const newStats = (): Stats => ({ dmg: 0, kills: 0, kos: 0, revives: 0, kits: 0 });
export interface Player extends Body {
  slot: number; hero: Hero; hn: number; hp: number; ko: boolean; on: boolean; yaw: number; aimY: number; aimP: number; in: Input; atk: boolean; rev: boolean; press: { k: string | number; t: number }[];
  atkCd: number; combo: number; comboT: number; cds: number[]; ult: number; inv: number; stun: number; force: number; fx: number; fy: number; fz: number; move: string; moveT: number; moveLen: number; reviveT: number; stats: Stats; hitIds: Set<number>; dashP: Power | null; slamming: boolean; guard: number; rage: number; giant: number; /** a tap on attack waits here until the arm is free */ tap: number; /** meter for transforming, and seconds left in the transformed body */ tf: number; form: number; team: number; cpu: boolean; /** seconds until this player may return */ resp: number; imm: number; slowT: number; burnT: number; burnBy: number; ache: number; acheT: number; body: Mob | null;
}
export interface Mob { id: number; type: string; x: number; y: number; z: number; vy: number; yaw: number; hp: number; max: number; dmg: number; speed: number; r: number; h: number; boss: boolean; state: string; t: number; cd: number; tgt: number; re: number; stun: number; slow: number; burn: number; burnBy: number; bt: number; kx: number; kz: number; lift: number; dead: boolean; far?: number; orbit: number; dx: number; dz: number; /** another player, in a fight between players */ pl?: Player }
export interface Boss extends Mob { def: BossDef; shield: number; shieldMax: number; gates: number; last: string; scaled: number }
interface Shot { id: number; kind: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; dmg: number; ttl: number; by: number; pw: Power | null; tgt: number; hops: number; hit: Set<number> }
interface Zone { id: number; kind: number; x: number; y: number; z: number; a: number; b: number; t: number; dur: number; age: number; dmg: number; hit: Set<number>; by: number; pw: Power | null; tick: number; yaw: number; pitch: number; /** how it looks (STYLE) */ st?: number; /** seconds it holds you still */ hold?: number; /** a power that travels */ v?: [number, number, number] }
export type Outcome = null | 'clear' | 'defeat' | 'over';
const R = Math.round, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), d3 = (a: { x: number; y: number; z: number }, x: number, y: number, z: number) => Math.hypot(a.x - x, a.y - y, a.z - z);
const LEN: Record<string, number> = { hit1: .36, hit2: .36, hit3: .52, slam: .55, dodge: .48, hurt: .32, push: .5, raise: .6, spin: .6, stomp: .6, throw: .42, hold: .95, ult: 1.1, shoot: .38, pray: 1.1, grow: 1.3, aim: .95, tandav: 4 };

/** The whole fight for one room. Plain TypeScript: runs in a Durable Object, in the browser for solo practice, and in tests. */
export class Sim {
  tick = 0; time = 0; level = 0; players: Player[] = []; mobs: Mob[] = []; shots: Shot[] = []; zones: Zone[] = []; kits: { id: number; x: number; y: number; z: number; ttl: number }[] = []; boss: Boss | null = null; events: Ev[] = []; totalKills = 0; boxes: Boxes = cityCopy(LEVELS[0].seed); /** storeys left on each building that has been broken */ broken = new Map<number, number>(); private cracks = new Map<number, number>(); private newBreak = false; /** which battle site is active */ at = 0; get site() { return this.boxes.land.sites[Math.min(3, this.at)]; }
  wave = 0; mode: 'wait' | 'wave' | 'rest' | 'boss' | 'done' = 'wait'; private queue: string[] = []; private wt = 0; private drip = 0; private nextKit = 6; private nid = 1; private jobs: { at: number; f: () => void }[] = []; private budget = 0; /** the last blow on the boss, played out in slow motion */ fin: { slot: number; t: number; land: number } | null = null;
  constructor(public rnd: () => number = Math.random) {}
  private id() { return this.nid++ % 60000; } emit(...e: Ev) { this.events.push(e); } private after(s: number, f: () => void) { this.jobs.push({ at: this.time + s, f }); } private rr(a: number, b: number) { return a + this.rnd() * (b - a); }
  get n() { return Math.max(1, this.players.filter(p => p.on).length); } up() { return this.players.filter(p => p.on && !p.ko); } by(s: number) { return this.players.find(p => p.slot === s); }

  // ---- players ----
  addPlayer(slot: number, hero: string) {
    const f = this.up()[0], a = slot * .628; const p: Player = { slot, hero: heroOf(hero), hn: HEROES.findIndex(h => h.id === hero), hp: BAL.hp, ko: false, on: true, x: f ? f.x + 1.5 : this.site[0] + Math.sin(a) * 7, y: f ? f.y : 0, z: f ? f.z : this.site[1] + 12 + Math.cos(a) * 5, vx: 0, vy: 0, vz: 0, ground: true, fly: false, stam: BAL.stamina, yaw: Math.PI, aimY: Math.PI, aimP: 0, in: { x: 0, z: 0, v: 0, boost: false }, atk: false, rev: false, press: [], atkCd: 0, combo: 0, comboT: 0, cds: Array(POWERS).fill(0), ult: 0, inv: 2, stun: 0, force: 0, fx: 0, fy: 0, fz: 0, move: '', moveT: 0, moveLen: 0, reviveT: 0, stats: newStats(), hitIds: new Set(), dashP: null, slamming: false, guard: 0, rage: 0, giant: 0, tap: 0, tf: 0, form: 0, team: 0, cpu: false, resp: 0, imm: 0, slowT: 0, burnT: 0, burnBy: -1, ache: 0, acheT: 0, body: null };
    this.players.push(p); this.players.sort((a, b) => a.slot - b.slot); return p;
  }
  removePlayer(s: number) { this.players = this.players.filter(p => p.slot !== s); }
  setConnected(s: number, on: boolean) { const p = this.by(s); if (!p || p.on === on) return; p.on = on; p.in = { x: 0, z: 0, v: 0, boost: false }; p.atk = p.rev = false; p.press = []; if (on) { p.inv = 2; const f = this.up().find(q => q !== p); if (f) { p.x = f.x; p.y = f.y + .2; p.z = f.z; } } }
  /** Browsers only ever send buttons and a direction. Everything is range-checked here. */
  input(slot: number, m: ClientMsg) {
    const p = this.by(slot); if (!p) return; const c = (v: unknown, a = 1) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, -a, a) : 0);
    if (m.t === 'i') { const b = c(m.b, 7) | 0; p.in = { x: c(m.x), z: c(m.z), v: c(m.v), boost: !!(b & 2) }; if (b & 1 && !p.atk) p.tap = .5; p.atk = !!(b & 1); p.rev = !!(b & 4); p.aimY = c(m.y, 7); p.aimP = c(m.p, 1.4); }
    else if (m.t === 'b') { if (!['j', 'd', 'f', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 't'].includes(m.k)) return; p.aimY = c(m.y, 7); p.aimP = c(m.p, 1.4); if (p.press.length < 4) p.press.push({ k: m.k, t: .28 }); }
  }
  private play(p: Player, move: string, len = LEN[move] ?? .5) { p.move = move; p.moveT = 0; p.moveLen = len; }
  /** The enemy you most likely mean: close to your aim, with wide help for thumbs. */
  private target(p: Player, range: number, cone = .75) {
    return pickAim((this.pv ? this.rivals(p) : this.mobs).filter(m => !m.dead && m.state !== 'blink').map(m => ({ ...this.mid(m), r: m.r, m })), p, p.aimY, p.aimP, range, this.boxes, cone)?.m ?? null;
  }
  private mid(m: Mob) { return { x: m.x, y: m.y + (m.boss ? 0 : m.h / 2), z: m.z }; }
  /** what a player's blow can touch: asuras, or players of the other side */
  private near(x: number, y: number, z: number, r: number, p?: Player) { return (this.pv ? this.rivals(p) : this.mobs).filter(m => !m.dead && d3(this.mid(m), x, y, z) < r + m.r); }
  /** every player as a target for the others */
  private rivals(p?: Player) { const l: Mob[] = []; for (const q of this.players) { if (!q.on || q.ko || (p && q.team === p.team)) continue; const k = this.size(q), b = (q.body ??= { id: 60000 + q.slot, type: 'player', yaw: 0, hp: 1, max: 1, dmg: 0, speed: 0, boss: false, state: 'move', t: 0, cd: 0, tgt: -1, re: 0, stun: 0, slow: 0, burn: 0, burnBy: -1, bt: 0, kx: 0, kz: 0, lift: 0, dead: false, orbit: 1, dx: 0, dz: 0, x: 0, y: 0, z: 0, vy: 0, r: .6, h: 2.3, pl: q }); b.x = q.x; b.y = q.y; b.z = q.z; b.r = .6 * Math.sqrt(k); b.h = 2.3 * k; b.dead = false; l.push(b); } return l; }
  /** 1 for the normal body */
  private size(p: Player) { return p.giant > 0 ? GIANT * .74 : p.form > 0 ? FORM_SIZE : 1; }
  /** one player's blow on another */
  private wound(q: Player, dmg: number, by: Player | undefined, o: { kb?: number; stun?: number; slow?: number; burn?: number; fx?: number; fz?: number; pull?: number; lift?: number }) {
    if (!by || by.team === q.team || q.ko || !q.on || q.inv > 0 || this.pv!.hold > 0) return 0; const raw = dmg; dmg *= PVP.hit * q.hero.taken * (by.rage > 0 || by.giant > 0 ? 1 / PVP.giant * .85 : 1) * (by.form > 0 ? 1.25 : 1) * (q.guard > 0 ? .45 : 1) * (q.form > 0 ? PVP.form : 1) * (q.giant > 0 ? PVP.giant : 1); q.hp -= dmg; by.stats.dmg += dmg; by.ult = Math.min(BAL.ultMax, by.ult + raw * .10); by.tf = Math.min(100, by.tf + raw * FORM_HIT); q.ult = Math.min(BAL.ultMax, q.ult + raw * .05); q.tf = Math.min(100, q.tf + raw * .03); q.ache += dmg; this.emit('dmg', 60000 + q.slot, Math.max(1, R(dmg)), by.slot, raw > 25 ? 1 : 0);
    if (o.slow) q.slowT = Math.max(q.slowT, Math.min(1.4, o.slow * .7)); if (o.burn) { q.burnT = Math.max(q.burnT, Math.min(2, o.burn * .6)); q.burnBy = by.slot; }
    if (q.giant <= 0 && q.guard <= 0) { if (o.fx !== undefined && q.force <= 0) { const dx = q.x - o.fx, dz = q.z - o.fz!, l = Math.hypot(dx, dz) || 1, k = o.pull ? -Math.min(9, l * 1.6) * o.pull : (o.kb ?? 0) * .55; if (Math.abs(k) > 1.5) { q.force = .16; q.fx = dx / l * k; q.fz = dz / l * k; q.fy = o.lift ? 7 : 0; q.dashP = null; } } if (o.stun && q.imm <= 0) { const t = Math.min(.95, o.stun * .42); if (t > .1) { q.stun = Math.max(q.stun, t); q.imm = t + 1.5; if (!['ult', 'grow', 'pray', 'aim', 'tandav'].includes(q.move)) this.play(q, 'hurt', Math.max(.32, t)); } } }
    if (q.hp <= 0) { q.hp = 0; q.ko = true; q.stats.kos++; q.force = 0; q.dashP = null; q.slamming = false; q.giant = q.form = q.rage = 0; q.resp = PVP.respawn; by.stats.kills++; this.emit('ko', q.slot, by.slot); this.pv!.score[by.team]++; } return dmg;
  }

  private punch(p: Player) {
    const air = !p.ground && !p.fly; if (air && p.y > 1.5 && !p.hero.bow) { p.slamming = true; p.vy = -34; this.play(p, 'slam', .9); p.atkCd = .6; return; }
    const big = p.giant > 0, up = big ? GIANT : p.form > 0 ? FORM_SIZE : 1; if (p.hero.bow) { const t = this.target(p, 40, .5), c = t ? this.mid(t) : null, ax = Math.sin(p.aimY) * Math.cos(p.aimP), ay = Math.sin(p.aimP), az = Math.cos(p.aimY) * Math.cos(p.aimP); let dx = c ? c.x - p.x : ax, dy = c ? c.y - p.y - 1.35 * up : ay, dz = c ? c.z - p.z : az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; p.yaw = Math.atan2(dx, dz); p.atkCd = .36; this.play(p, 'shoot'); { const far = c ? l : 34; this.emit('atk', p.slot, 1, R((p.x + dx * far) * Q), R((p.y + 1.35 * up + dy * far) * Q), R((p.z + dz * far) * Q)); } this.after(.1, () => { if (!p.ko) this.shots.push({ id: this.id(), kind: shotKind(p.hn, BOW), x: p.x + dx * .8, y: p.y + 1.35 * up, z: p.z + dz * .8, vx: dx * 52, vy: dy * 52, vz: dz * 52, dmg: p.hero.punch, ttl: .85, by: p.slot, pw: null, tgt: t?.id ?? -1, hops: 0, hit: new Set() }); }); return; }
    p.combo = p.comboT > 0 ? (p.combo % 3) + 1 : 1; p.comboT = .75; const last = p.combo === 3; p.atkCd = last ? .5 : .3; this.play(p, 'hit' + p.combo); this.emit('atk', p.slot, p.combo);
    const t = this.target(p, 7, 1.2); p.yaw = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.aimY;
    if (t) { const c = this.mid(t), d = d3(p, c.x, c.y - .9, c.z) - t.r; if (d > (big ? 3.6 : .9)) { p.force = .1; const s = Math.min(22, (d - .6) / .12), l = d3(p, c.x, c.y - .9, c.z) || 1; p.fx = (c.x - p.x) / l * s; p.fz = (c.z - p.z) / l * s; p.fy = p.fly || t.boss ? (c.y - .9 - p.y) / l * s : 0; } }
    this.after(last ? .2 : .12, () => { if (p.ko || !p.on) return; const x = p.x + Math.sin(p.yaw) * (big ? 2.6 : 1.3), z = p.z + Math.cos(p.yaw) * (big ? 2.6 : 1.3); let k = 0; for (const m of this.near(x, p.y + 1, z, (last ? 2.3 : 1.7) + (big ? 2 : p.form > 0 ? 1.1 : 0), p)) { if (k++ >= (last ? 5 : 3)) break; this.hit(m, p.hero.punch * (last ? 1.9 : 1), p, { kb: last ? 11 : 3, stun: last ? .5 : .22, fx: p.x, fz: p.z }); } if (k) this.emit('thud', R(x * Q), R((p.y + 1.1) * Q), R(z * Q), last ? 1 : 0); else { const wx = p.x + Math.sin(p.yaw) * 2, wz = p.z + Math.cos(p.yaw) * 2; if (this.inWall(wx, p.y + 1.1, wz)) { this.emit('chip', R((x + wx) / 2 * Q), R((p.y + 1.1) * Q), R((z + wz) / 2 * Q), last ? 2 : 1); this.smash(wx, p.y + 1.1, wz, .6, p.hero.punch * (big ? 6 : 1.6)); } } });
  }
  private cast(p: Player, k: number) {
    const w = p.hero.powers[k]; if (k === FORM && p.form <= 0) return; if (k === ULT) { if (p.ult < BAL.ultMax) return; p.ult = 0; p.inv = Math.max(p.inv, 1.2); } else { if (p.cds[k] > 0) return; p.cds[k] = w.cd; }
    const t = this.target(p, w.range || 14), c = t ? this.mid(t) : null, ax = Math.sin(p.aimY) * Math.cos(p.aimP), ay = Math.sin(p.aimP), az = Math.cos(p.aimY) * Math.cos(p.aimP), far = Math.min(w.range, sight(this.boxes, p.x, p.y + 1.3, p.z, ax, ay, az, w.range)); let tx = c ? c.x : p.x + ax * far * .8, ty = c ? c.y : Math.max(0, p.y + 1.2 + ay * far * .8), tz = c ? c.z : p.z + az * far * .8;
    p.yaw = Math.atan2(tx - p.x, tz - p.z) || p.aimY; p.atkCd = Math.max(p.atkCd, .3); this.play(p, w.move, w.move === 'aim' ? (w.dur ?? .8) + (w.cast ?? .1) + .15 : w.move === 'tandav' ? w.dur : undefined);
    if (k === ULT) p.giant = GIANT_TIME; const up = p.giant > 0 ? GIANT : p.form > 0 ? FORM_SIZE : 1; if (w.rage) p.rage = w.rage; if (w.guard) this.after(w.cast ?? .1, () => { for (const q of this.up()) if (q.team === p.team && d3(q, p.x, p.y, p.z) < (k === ULT ? 40 : w.r + 2)) q.guard = w.guard!; });
    if (w.shape === 'zone' && w.range <= 12) { tx = p.x; ty = p.y; tz = p.z; } if (w.shape === 'nova') { tx = p.x; ty = p.y + 1; tz = p.z; }
    this.emit('pw', p.slot, k, R(p.x * Q), R(p.y * Q), R(p.z * Q), R(tx * Q), R(ty * Q), R(tz * Q)); const dirTo = (from: number) => { const dx = tx - p.x, dy = ty - p.y - from, dz = tz - p.z, l = Math.hypot(dx, dy, dz) || 1; return [dx / l, dy / l, dz / l]; };
    const area = (x: number, y: number, z: number) => { if (p.ko) return; for (const m of this.near(x, y, z, w.r, p)) { this.hit(m, w.dmg, p, { kb: w.kb, stun: w.stun, slow: w.slow, burn: w.burn, fx: x, fz: z, pull: w.pull, lift: w.lift }); } if (w.heal) this.healNear(x, y, z, k === ULT ? 60 : w.r, w.heal, p.team); this.emit('area', p.hn, k, R(x * Q), R(y * Q), R(z * Q), R(w.r * Q)); if (!w.heal || k === ULT) this.smash(x, y, z, w.r * .9, w.dmg * (k === ULT ? 1.2 : 1.5)); };
    switch (w.shape) {
      case 'shot': case 'bounce': this.after(.12, () => { if (p.ko) return; const [dx, dy, dz] = dirTo(1.25 * up), yaw = Math.atan2(dx, dz), n = w.shape === 'bounce' ? 1 : w.count ?? 1; for (let i = 0; i < n; i++) { const a = yaw + (i - (n - 1) / 2) * (w.spread ?? 0), hv = Math.hypot(dx, dz), s = w.speed!; this.shots.push({ id: this.id(), kind: shotKind(p.hn, k), x: p.x + Math.sin(a) * .8, y: p.y + 1.25 * up, z: p.z + Math.cos(a) * .8, vx: Math.sin(a) * hv * s, vy: dy * s, vz: Math.cos(a) * hv * s, dmg: w.dmg, ttl: w.range / s * 1.25, by: p.slot, pw: w, tgt: w.home || w.shape === 'bounce' ? t?.id ?? -1 : -1, hops: w.shape === 'bounce' ? w.count! : 0, hit: new Set() }); } }); break;
      case 'beam': { const [dx, dy, dz] = dirTo(1.3 * up), yaw = Math.atan2(dx, dz), pit = Math.asin(clamp(dy, -1, 1)); this.zones.push({ id: this.id(), kind: 4 + p.hn, x: p.x, y: p.y + 1.3 * up, z: p.z, a: w.range, b: w.r, t: (w.cast ?? .1), dur: w.dur!, age: 0, dmg: w.dmg, hit: new Set(), by: p.slot, pw: w, tick: 0, yaw, pitch: pit }); break; }
      case 'nova': this.after(w.cast ?? .2, () => area(p.x, p.y + 1, p.z)); break;
      case 'burst': this.after(w.cast ?? .2, () => { if (t && !t.dead) { const q = this.mid(t); tx = q.x; ty = q.y; tz = q.z; } area(tx, ty, tz); }); break;
      case 'zone': if (w.glide) { const d = t || p.fly ? dirTo(1) : [ax, 0, az], l = Math.hypot(d[0], d[1], d[2]) || 1, [dx, dy, dz] = d.map(q => q / l), st = p.giant > 0 ? 6 : 2.5; this.zones.push({ id: this.id(), kind: 4 + p.hn, x: p.x + dx * st, y: Math.max(0, p.y), z: p.z + dz * st, a: w.r, b: 0, t: .12, dur: w.dur!, age: 0, dmg: w.dmg, hit: new Set(), by: p.slot, pw: w, tick: 0, yaw: Math.atan2(dx, dz), pitch: 0, v: [dx * w.glide, dy * w.glide, dz * w.glide] }); break; }
        this.zones.push({ id: this.id(), kind: 4 + p.hn, x: tx, y: Math.max(0, t && !t.boss && (FOES[t.type]?.hover || (t.pl && t.y > 3)) ? t.y : Math.min(ty, p.y + 3)), z: tz, a: w.r, b: 0, t: .15, dur: w.dur!, age: 0, dmg: w.dmg, hit: new Set(), by: p.slot, pw: w, tick: 0, yaw: 0, pitch: 0 }); break;
      case 'dash': { const [dx, dy, dz] = t ? dirTo(1) : [ax, p.fly ? ay : 0, az], s = w.range / w.dur!; p.force = w.dur!; p.fx = dx * s; p.fy = p.fly || (t && t.y > 3) ? dy * s : 0; p.fz = dz * s; p.dashP = w; p.hitIds = new Set(); p.inv = Math.max(p.inv, w.dur! + .2); break; }
      case 'leap': { const d = Math.max(.32, Math.min(.6, d3(p, tx, ty, tz) / 34)); p.force = d; p.fx = (tx - p.x) / d; p.fz = (tz - p.z) / d; p.fy = (Math.max(0, ty - 1) - p.y) / d; p.inv = Math.max(p.inv, d + .25); this.after(d, () => area(p.x, p.y + .8, p.z)); break; }
      case 'chain': this.after(.1, () => { let m = t, x = p.x, y = p.y + 1.3 * up, z = p.z; const seen = new Set<number>(); for (let i = 0; i < w.count! && m && !p.ko; i++) { const q = this.mid(m); this.emit('arc', p.hn, R(x * Q), R(y * Q), R(z * Q), R(q.x * Q), R(q.y * Q), R(q.z * Q)); seen.add(m.id); this.hit(m, w.dmg * (1 - i * .12), p, { stun: .25, kb: 2, fx: x, fz: z }); [x, y, z] = [q.x, q.y, q.z]; m = this.near(x, y, z, w.r, p).filter(o => !seen.has(o.id)).sort((a, b) => d3(a, x, y, z) - d3(b, x, y, z))[0] ?? null; } }); break;
    }
  }
  private healNear(x: number, y: number, z: number, r: number, v: number, team = 0) { if (this.pv) v *= .55; for (const q of this.up()) if (q.team === team && d3(q, x, y, z) < r + 1 && q.hp < BAL.hp) { q.hp = Math.min(BAL.hp, q.hp + v); this.emit('heal', q.slot, R(v)); } }

  private runPlayers() {
    for (const p of this.players) {
      if (!p.on) continue; p.atkCd -= DT; p.comboT -= DT; p.inv -= DT; p.stun -= DT; p.guard -= DT; p.rage -= DT; p.giant -= DT; p.tap -= DT; p.imm -= DT; p.slowT -= DT; p.resp -= DT; if (p.form > 0) { p.form -= DT; if (p.form <= 0) this.emit('form', p.slot, 0); } else if (this.mode === 'wave' || this.mode === 'boss' || this.pv) p.tf = Math.min(100, p.tf + FORM_SEC * DT); if (p.burnT > 0 && !p.ko) { p.burnT -= DT; if (this.tick % 15 === 0) this.wound(p, 10, this.by(p.burnBy), {}); } p.acheT -= DT; if (p.ache > .6 && p.acheT <= 0) { this.emit('hurt', p.slot, Math.max(1, R(p.ache))); p.ache = 0; p.acheT = .28; } p.moveT += DT; p.cds = p.cds.map(c => Math.max(0, c - DT)); if (p.move && p.moveT > p.moveLen) p.move = '';
      if (p.ko) { p.press = []; p.fly = false; p.move = 'ko'; stepBody(p, { x: 0, z: 0, v: 0, boost: false }, 0, this.boxes, DT); continue; }
      const free = p.stun <= 0 && p.force <= 0;
      if (free) for (const q of p.press) { if (q.t <= 0) continue; if (q.k === 'j') { jumpBody(p); this.emit('jump', p.slot, p.fly ? 1 : 0); q.t = 0; } else if (q.k === 'f') { p.fly = !p.fly; if (p.fly && p.ground) { p.vy = 9; p.y += .3; p.ground = false; } q.t = 0; } else if (q.k === 'd') { if (p.stam >= BAL.dodgeCost) { p.stam -= BAL.dodgeCost; const l = Math.hypot(p.in.x, p.in.z), dx = l > .2 ? p.in.x / l : Math.sin(p.aimY), dz = l > .2 ? p.in.z / l : Math.cos(p.aimY); p.force = .3; p.fx = dx * 21; p.fz = dz * 21; p.fy = 0; p.yaw = Math.atan2(dx, dz); p.inv = Math.max(p.inv, .42); this.play(p, 'dodge'); this.emit('dodge', p.slot); } q.t = 0; } else if (q.k === 't') { if (p.form > 0) { if (p.cds[FORM] <= 0 && p.move !== 'aim') { this.cast(p, FORM); q.t = 0; } } else if (p.tf >= 100) { q.t = 0; p.tf = 0; p.form = FORM_TIME; p.cds[FORM] = 1.2; p.inv = Math.max(p.inv, 1.1); p.hp = Math.min(BAL.hp, p.hp + (this.pv ? 15 : 40)); this.play(p, 'grow', .9); this.emit('form', p.slot, 1); for (const m of this.near(p.x, p.y + 1, p.z, 7, p)) this.hit(m, 20, p, { kb: 16, stun: .8, fx: p.x, fz: p.z }); } } else if (typeof q.k === 'number' && q.k !== FORM && (q.k === ULT ? p.ult >= BAL.ultMax : p.cds[q.k] <= 0) && p.move !== 'aim') { this.cast(p, q.k); q.t = 0; } if (p.force > 0) break; }
      p.press = p.press.map(q => ({ k: q.k, t: q.t - DT })).filter(q => q.t > 0);
      if (free && (p.atk || p.tap > 0) && p.atkCd <= 0 && !p.rev && p.force <= 0) { p.tap = 0; this.punch(p); }
      if (p.force > 0) {
        p.force -= DT; p.vx = p.fx; p.vz = p.fz; p.x += p.fx * DT; p.y += p.fy * DT; p.z += p.fz * DT; p.vy = p.fy * .3; { const x = p.x, z = p.z; p.ground = collide(this.boxes, p, .5, H); if (p.dashP && Math.hypot(p.x - x, p.z - z) > .05) { this.smash(x, p.y + 1, z, 1.2, 22); this.emit('chip', R(x * Q), R((p.y + 1) * Q), R(z * Q), 2); } }
        if (p.dashP) { for (const m of this.near(p.x, p.y + 1, p.z, p.dashP.r, p)) if (!p.hitIds.has(m.id)) { p.hitIds.add(m.id); this.hit(m, p.dashP.dmg, p, { kb: p.dashP.kb, stun: p.dashP.stun, fx: p.x - p.fx, fz: p.z - p.fz }); const c = this.mid(m); this.emit('thud', R(c.x * Q), R(c.y * Q), R(c.z * Q), 1); } }
        if (p.force <= 0) { p.vx *= .3; p.vz *= .3; p.dashP = null; }
      } else {
        const busy = p.stun > 0 || p.move === 'ult' || p.move === 'grow' || p.move === 'pray' || p.move === 'aim', sl = p.rev ? .2 : busy ? .25 : p.move.startsWith('hit') || p.move === 'shoot' ? .55 : 1; stepBody(p, p.in, p.hero.speed * (p.slowT > 0 ? .62 : 1), this.boxes, DT, sl); if (!p.move && Math.hypot(p.in.x, p.in.z) > .1) p.yaw = Math.atan2(p.in.x, p.in.z);
        if (p.slamming && (p.ground || p.fly)) { p.slamming = false; if (p.ground) { this.emit('area', p.hn, SLAM, R(p.x * Q), R(p.y * Q), R(p.z * Q), 4 * Q); for (const m of this.near(p.x, p.y + .5, p.z, 4, p)) this.hit(m, p.hero.punch * 2.4, p, { kb: 9, stun: .6, fx: p.x, fz: p.z }); } }
      }
    }
  }

  // ---- buildings break from the top down ----
  smash(x: number, y: number, z: number, r: number, power: number) {
    if (power <= 0) return; const full = city(LEVELS[this.level].seed), left = (i: number) => this.broken.get(i) ?? storeys(full[i]), near: { i: number; d: number }[] = [];
    this.boxes.forEach((b, i) => { if (!b.w || b.kind === 'pad' || b.kind === 'bridge' || b.kind === 'wreck' || b.kind === 'fallen') return; const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2), dz = Math.max(0, Math.abs(z - b.z) - b.d / 2), dy = Math.max(0, y - b.y1, b.y0 - y), d = Math.hypot(dx, dy, dz); if (d < r) near.push({ i, d }); });
    const done = new Set<number>(); for (const { i } of near.sort((a, b) => a.d - b.d).slice(0, 5)) { const t = topOf(this.boxes, full, i, left); if (done.has(t)) continue; done.add(t); const low = full[t].y0 < .1 ? 1 : 0; let c = (this.cracks.get(t) ?? 0) + power, n = left(t), k = 0; while (c >= 85 && n > low && k < 2) { c -= 85; n--; k++; } this.cracks.set(t, Math.min(c, 84)); if (k) { this.broken.set(t, n); cutTo(this.boxes[t], full[t], n); this.newBreak = true; this.emit('break2', t, n, R(x * Q), R(y * Q), R(z * Q)); } }
  }
  private inWall(x: number, y: number, z: number) { return boxesNear(this.boxes, x, z).some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2 && y < b.y1 && y > b.y0); }

  // ---- damage: the only places where health goes down ----
  hit(m: Mob, dmg: number, by: Player | undefined, o: { kb?: number; stun?: number; slow?: number; burn?: number; fx?: number; fz?: number; pull?: number; lift?: number } = {}) {
    if (m.pl) return this.wound(m.pl, dmg, by, o); if (m.dead) return 0; if (by && by.rage > 0) dmg *= 1.4; if (by && by.form > 0) dmg *= 1.35; const b = m.boss ? (m as Boss) : null;
    if (b) {
      if (b.state === 'doom' || this.fin) return 0; if (b.state === 'intro' || b.state === 'gate' || b.state === 'blink') { this.emit('block', b.id); return 0; }
      if (b.shield > 0) { const s = Math.min(b.shield, dmg); b.shield -= s; this.emit('dmg', b.id, R(s), by?.slot ?? -1, 2); if (by) by.stats.dmg += s; if (b.shield <= 0) { b.stun = 2.4; this.emit('break', b.id); } return s; }
      dmg = Math.min(dmg, this.budget); const g = BAL.gates[b.gates]; if (g !== undefined) dmg = Math.min(dmg, Math.max(0, b.hp - b.max * g)); if (dmg <= .01) return 0; this.budget -= dmg;
    }
    dmg = Math.min(dmg, m.hp); m.hp -= dmg; if (by) { by.stats.dmg += dmg; by.ult = Math.min(BAL.ultMax, by.ult + dmg * .17); if (by.form <= 0) by.tf = Math.min(100, by.tf + dmg * FORM_HIT); } this.emit('dmg', m.id, Math.max(1, R(dmg)), by?.slot ?? -1, dmg > 25 ? 1 : 0);
    if (o.slow) m.slow = Math.max(m.slow, .8); if (o.burn) { m.burn = Math.max(m.burn, o.burn); m.burnBy = by?.slot ?? -1; }
    if (!b) { const big = FOES[m.type].brain === 'heavy' ? .4 : 1; if (o.fx !== undefined) { const dx = m.x - o.fx, dz = m.z - o.fz!, l = Math.hypot(dx, dz) || 1, k = o.pull ? -Math.min(24, l * 3.4) * o.pull : (o.kb ?? 0) * big; if (k) { m.kx = dx / l * k; m.kz = dz / l * k; } } if (o.stun) { m.stun = Math.max(m.stun, o.stun * (big < 1 && o.stun < .4 ? 0 : big < 1 ? .6 : 1)); if (m.stun > 0 && m.state === 'wind') { m.state = 'move'; m.cd = Math.max(m.cd, .6); } } if (o.lift) m.lift = 1.2; }
    if (b && m.hp <= .01) { m.hp = 1; this.fin = { slot: by && by.on && !by.ko ? by.slot : -1, t: -1, land: 0 }; return dmg; }
    if (m.hp <= .01) { m.hp = 0; m.dead = true; this.totalKills++; if (by) by.stats.kills++; const c = this.mid(m); this.emit(b ? 'bossdead' : 'die', m.id, m.type, R(c.x * Q), R(c.y * Q), R(c.z * Q)); }
    return dmg;
  }
  hurt(p: Player, dmg: number, x: number, z: number, kb = 7) {
    if (this.fin || !p.on || p.ko || p.inv > 0) return false; dmg = Math.max(1, R(dmg * p.hero.taken * (p.guard > 0 ? .3 : 1) * (p.form > 0 ? .7 : 1))); p.hp = Math.max(0, p.hp - dmg); p.inv = BAL.invuln; p.reviveT = 0; p.ult = Math.min(BAL.ultMax, p.ult + 4); this.emit('hurt', p.slot, dmg);
    if (p.guard <= 0 && !['aim', 'ult', 'grow', 'pray', 'tandav'].includes(p.move)) { p.stun = .2; this.play(p, 'hurt'); const l = Math.hypot(p.x - x, p.z - z) || 1; p.vx = (p.x - x) / l * kb; p.vz = (p.z - z) / l * kb; }
    if (p.hp <= 0) { p.ko = true; p.stats.kos++; p.force = 0; p.dashP = null; p.slamming = false; this.emit('ko', p.slot); } return true;
  }

  private runShots() {
    for (const s of this.shots) {
      s.ttl -= DT;
      if (s.tgt >= 0) { const m = (this.pv ? this.rivals(this.by(s.by)) : this.mobs).find(m => m.id === s.tgt && !m.dead); if (m) { const c = this.mid(m), sp = Math.hypot(s.vx, s.vy, s.vz), d = d3(s, c.x, c.y, c.z) || 1, k = s.hops ? .5 : .17; s.vx += ((c.x - s.x) / d * sp - s.vx) * k; s.vy += ((c.y - s.y) / d * sp - s.vy) * k; s.vz += ((c.z - s.z) / d * sp - s.vz) * k; } else if (s.by >= 0) s.tgt = this.near(s.x, s.y, s.z, this.pv ? 9 : 14, this.by(s.by)).filter(m => !s.hit.has(m.id))[0]?.id ?? -1; }
      s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
      if (s.by >= 0) {
        const p = this.by(s.by), w = s.pw; for (const m of this.near(s.x, s.y, s.z, Math.min(w?.r ?? 1, 1.3) * .6 + .3, p)) {
          if (s.hit.has(m.id)) continue; s.hit.add(m.id); const splash = w && w.r >= 2.5; for (const o of splash ? this.near(s.x, s.y, s.z, w!.r, p) : [m]) this.hit(o, s.dmg, p, { kb: w?.kb ?? 3, stun: .15, slow: w?.slow, burn: w?.burn, fx: s.x - s.vx, fz: s.z - s.vz }); this.emit('pop', s.kind, R(s.x * Q), R(s.y * Q), R(s.z * Q));
          if (s.hops > 1) { s.hops--; const c = this.mid(m), n = this.near(c.x, c.y, c.z, 13, p).filter(o => !s.hit.has(o.id))[0]; s.tgt = n ? n.id : -1; s.ttl = n ? 1 : 0; } else if (!w?.pierce) s.ttl = 0; break;
        }
      } else for (const p of this.up()) if (d3(s, p.x, p.y + 1, p.z) < 1 && this.hurt(p, s.dmg, s.x - s.vx, s.z - s.vz, 4)) { s.ttl = 0; this.emit('pop', s.kind, R(s.x * Q), R(s.y * Q), R(s.z * Q)); break; }
      if (s.y < .1 || s.ttl > 0 && !s.hops && boxesNear(this.boxes, s.x, s.z).some(b => Math.abs(s.x - b.x) < b.w / 2 && Math.abs(s.z - b.z) < b.d / 2 && s.y < b.y1 && s.y > b.y0)) { if (s.ttl > 0) { this.emit('pop', s.kind, R(s.x * Q), R(s.y * Q), R(s.z * Q)); if (s.y > .1) { this.emit('chip', R((s.x - s.vx * DT) * Q), R(s.y * Q), R((s.z - s.vz * DT) * Q), 1); this.smash(s.x, s.y, s.z, Math.max(.6, (s.pw?.r ?? 0) > 2 ? s.pw!.r : 0), s.dmg * 1.6); } } s.ttl = 0; }
    }
    this.shots = this.shots.filter(s => s.ttl > 0);
  }
  /** Is a point (body centre) within a beam? */
  private inBeam(z: Zone, x: number, y: number, zz: number, pad: number) { const dx = Math.sin(z.yaw) * Math.cos(z.pitch), dy = Math.sin(z.pitch), dz = Math.cos(z.yaw) * Math.cos(z.pitch), rx = x - z.x, ry = y - z.y, rz = zz - z.z, t = rx * dx + ry * dy + rz * dz; if (t < -1 || t > z.a + pad) return false; return Math.hypot(rx - dx * t, ry - dy * t, rz - dz * t) < z.b + pad; }
  private runZones() {
    for (const z of this.zones) {
      const w = z.pw, p = z.by >= 0 ? this.by(z.by) : undefined; if (w?.shape === 'beam' && p) { z.x = p.x; z.y = p.y + 1.3 * (p.giant > 0 ? GIANT : p.form > 0 ? FORM_SIZE : 1); z.z = p.z; if (p.ko) z.age = 99; } else if (w?.follow && p) { z.x = p.x; z.y = p.y; z.z = p.z; if (p.ko) z.age = 99; }
      if (z.t > 0) { z.t -= DT; if (z.t <= 0 && !w) this.emit('boom', z.kind, R(z.x * Q), R(z.y * Q), R(z.z * Q), R(z.a * Q), z.st ?? 0, R(z.yaw * 100)); if (z.t <= 0 && !w && z.kind === 0) this.smash(z.x, z.y + 1, z.z, z.a, z.dmg * 3); continue; } z.age += DT; if (z.v) { z.x += z.v[0] * DT; z.y = Math.max(0, z.y + z.v[1] * DT); z.z += z.v[2] * DT; }
      if (w) {
        z.tick -= DT; if (z.tick > 0) continue; z.tick += w.every!;
        if (w.shape === 'beam') { const cx = Math.sin(z.yaw) * Math.cos(z.pitch), cy = Math.sin(z.pitch), cz = Math.cos(z.yaw) * Math.cos(z.pitch), L = sight(this.boxes, z.x, z.y, z.z, cx, cy, cz, z.a); if (L < z.a - .5 && z.y + cy * L > .3) { this.emit('chip', R((z.x + cx * (L - .3)) * Q), R((z.y + cy * L) * Q), R((z.z + cz * (L - .3)) * Q), 1); this.smash(z.x + cx * L, z.y + cy * L, z.z + cz * L, Math.max(.8, w.r * .7), z.dmg); } for (const m of this.pv ? this.rivals(p) : this.mobs) { const c = this.mid(m); if (!m.dead && this.inBeam(z, c.x, c.y, c.z, m.r)) this.hit(m, z.dmg, p, { slow: w.slow, burn: w.burn, stun: w.stun, kb: 1.5, fx: z.x, fz: z.z }); } }
        else { if (!w.heal) this.smash(z.x, z.y + 2, z.z, w.r * .8, z.dmg * .5); for (const m of this.near(z.x, z.y + 1, z.z, w.r, p)) { this.hit(m, z.dmg, p, { slow: w.slow, burn: w.burn, stun: w.stun, lift: w.lift && !m.boss && m.lift <= 0 ? w.lift : 0, kb: w.kb, pull: w.pull ? .45 * w.pull : 0, fx: z.x, fz: z.z }); } if (w.heal) this.healNear(z.x, z.y, z.z, w.r, w.heal, p?.team ?? 0); }
        continue;
      }
      if (z.kind === 3) continue; const bossTurn = z.kind === 1 && z.b > 0; if (bossTurn) z.yaw += z.tick * DT; // boss beams sweep
      for (const q of this.up()) {
        if (z.hit.has(q.slot)) continue; const d = Math.hypot(q.x - z.x, q.z - z.z); let ok = false;
        if (z.kind === 0) ok = d < z.a + .3 && Math.abs(q.y - z.y) < 5; else if (z.kind === 1) ok = this.inBeam(z, q.x, q.y + 1, q.z, .4); else if (z.kind === 2) ok = Math.abs(d - z.a * z.age / z.dur) < 1.2 && q.y < z.y + 1.1;
        if (ok) { z.hit.add(q.slot); if (this.hurt(q, z.dmg, z.x, z.z, z.hold ? 0 : 11) && z.hold && !q.ko) { q.stun = z.hold; q.vx = q.vz = 0; this.emit('bind', q.slot, R(z.hold * 10)); } }
      }
    }
    this.zones = this.zones.filter(z => z.t > 0 || z.age < z.dur);
  }

  // ---- enemies ----
  spawn(type: string, x?: number, y?: number, z?: number) {
    const f = FOES[type], n = this.n, a = this.rnd() * 6.283, [sx, sz] = this.site, q = this.rr(20, PLAZA - 2), L = LEVELS[this.level]; const m: Mob = { id: this.id(), type, x: x ?? sx + Math.sin(a) * q, y: y ?? (f.hover ? 14 : 0), z: z ?? sz + Math.cos(a) * q, vy: 0, yaw: a + Math.PI, hp: f.hp * L.foeHp * BAL.enemyHp(n), max: f.hp * L.foeHp * BAL.enemyHp(n), dmg: f.dmg * L.foeDmg * BAL.enemyDmg(n), speed: f.speed * this.rr(.9, 1.12), r: f.r, h: f.h, boss: false, state: 'move', t: 0, cd: this.rr(.5, 1.6), tgt: -1, re: 0, stun: 0, slow: 0, burn: 0, burnBy: -1, bt: 0, kx: 0, kz: 0, lift: 0, dead: false, orbit: this.rnd() < .5 ? -1 : 1, dx: 0, dz: 0 };
    this.mobs.push(m); this.emit('spawn', m.id, type, R(m.x * Q), R(m.y * Q), R(m.z * Q)); return m;
  }
  private aim(m: Mob) { m.re -= DT; let p = this.by(m.tgt); if (!p || p.ko || !p.on || m.re <= 0) { m.re = this.rr(1.4, 2.6); const crowd = new Map<number, number>(); for (const o of this.mobs) if (o !== m) crowd.set(o.tgt, (crowd.get(o.tgt) ?? 0) + 1); const high = FOES[m.type]?.hover ? .4 : 1.6, sc = (q: Player) => Math.hypot(q.x - m.x, q.z - m.z) + q.y * high + 3 * (crowd.get(q.slot) ?? 0); p = this.up().sort((a, b) => sc(a) - sc(b))[0]; m.tgt = p?.slot ?? -1; } return p; }
  private runMobs() {
    for (const m of this.mobs) {
      if (m.dead) continue; m.slow -= DT; if (m.burn > 0) { m.burn -= DT; m.bt -= DT; if (m.bt <= 0) { m.bt = .5; this.hit(m, 4, this.by(m.burnBy)); } } if (m.boss || m.dead) continue; const f = FOES[m.type]; m.cd -= DT;
      if (m.kx || m.kz) { m.x += m.kx * DT; m.z += m.kz * DT; m.kx *= .87; m.kz *= .87; if (Math.hypot(m.kx, m.kz) < .4) m.kx = m.kz = 0; }
      if (m.lift > 0) { m.lift -= DT; m.vy = m.lift > .35 ? (4.2 - m.y) * 4 : -22; m.y += m.vy * DT; } else if (!f.hover) { m.vy -= 30 * DT; m.y += m.vy * DT; }
      if (f.hover && m.lift <= 0) m.vy = 0; collide(this.boxes, m, m.r * .8, m.h);
      if (m.stun > 0) { m.stun -= DT; continue; } const p = this.aim(m); if (!p) continue; let dx = p.x - m.x, dy = p.y - m.y, dz = p.z - m.z, d = Math.hypot(dx, dz) || .01; m.far = d > 30 ? (m.far ?? 0) + DT : 0; if (m.far > (d > 90 ? 1.5 : 5)) { const a = this.rnd() * 6.283, q = this.rr(16, 24); m.x = p.x + Math.sin(a) * q; m.z = p.z + Math.cos(a) * q; m.y = f.hover ? p.y + 10 : 0; m.vy = 0; m.far = 0; m.state = 'move'; collide(this.boxes, m, m.r * .8, m.h); this.emit('spawn', m.id, m.type, R(m.x * Q), R(m.y * Q), R(m.z * Q)); dx = p.x - m.x; dy = p.y - m.y; dz = p.z - m.z; d = Math.hypot(dx, dz) || .01; } const sp = m.speed * (m.slow > 0 ? .45 : 1);
      if (m.state === 'wind') { m.t -= DT * (m.slow > 0 ? .6 : 1); if (m.t <= 0) this.strike(m, p); continue; } if (m.state === 'act') { m.t -= DT; if (m.dx || m.dz) { m.x += m.dx * DT; m.z += m.dz * DT; for (const q of this.up()) if (d3(q, m.x, m.y, m.z) < 1.9) this.hurt(q, m.dmg, m.x, m.z); } if (m.t <= 0) { m.state = 'move'; m.dx = m.dz = 0; } continue; }
      m.yaw = Math.atan2(dx, dz);
      if (f.brain === 'flyer') { const wy = p.y + f.hover! + Math.sin(this.time * 1.3 + m.id) * 1.5, want = f.range * .55, k = d > want + 3 ? 1 : d < want - 3 ? -1 : 0; m.x += (dx / d * k + dz / d * .55 * m.orbit) * sp * DT; m.z += (dz / d * k - dx / d * .55 * m.orbit) * sp * DT; m.y += clamp(wy - m.y, -1, 1) * sp * .7 * DT; if (m.cd <= 0 && d < f.range) { m.state = 'wind'; m.t = f.wind; this.emit('tell', m.id); } continue; }
      if (m.cd <= 0 && d < f.range + (m.type === 'asura' ? 4.5 : 0) && Math.abs(dy) < 3.4) { m.state = 'wind'; m.t = f.wind; this.emit('tell', m.id); continue; }
      if (dy > 3 && d < 9 && m.type === 'asura' && m.cd <= 0 && m.y < .3) { m.vy = Math.min(24, Math.sqrt(2 * 30 * (dy + 1))); m.kx = dx * 1.8; m.kz = dz * 1.8; m.cd = 2.4; this.emit('tell', m.id); m.state = 'act'; m.t = .7; m.dx = m.dz = .01; continue; } // jump at low flyers
      if (d > f.range * .75) { m.x += dx / d * sp * DT; m.z += dz / d * sp * DT; }
    }
    for (let i = 0; i < this.mobs.length; i++) for (let j = i + 1; j < this.mobs.length; j++) { const a = this.mobs[i], b = this.mobs[j]; if (a.boss || b.boss || Math.abs(a.y - b.y) > 2.5) continue; const dx = b.x - a.x, dz = b.z - a.z, r = (a.r + b.r) * .95, d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || .1, k = (r - d) / d * .12; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  }
  private strike(m: Mob, p: Player) {
    const f = FOES[m.type]; m.state = 'act'; m.t = .35; m.cd = f.cd * this.rr(.85, 1.3); const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1;
    if (f.brain === 'flyer') { this.bullet(m.x, m.y + .5, m.z, p, 17, m.dmg, 200); this.emit('eshot', m.id); } else if (f.brain === 'heavy') this.zones.push({ id: this.id(), kind: 0, x: m.x + dx / d * 2.2, y: m.y, z: m.z + dz / d * 2.2, a: 4, b: 0, t: .01, dur: .2, age: 0, dmg: m.dmg, hit: new Set(), by: -1, pw: null, tick: 0, yaw: 0, pitch: 0, st: STYLE.blade }); else { this.emit('cut', m.id); m.dx = dx / d * 15; m.dz = dz / d * 15; }
  }
  private bullet(x: number, y: number, z: number, p: { x: number; y: number; z: number }, sp: number, dmg: number, kind: number, turn = 0) { const dx = p.x - x, dy = p.y + 1 - y, dz = p.z - z, l = Math.hypot(dx, dy, dz) || 1, a = Math.atan2(dx, dz) + turn, h = Math.hypot(dx, dz) / l; this.shots.push({ id: this.id(), kind, x, y, z, vx: Math.sin(a) * h * sp, vy: dy / l * sp, vz: Math.cos(a) * h * sp, dmg, ttl: 4, by: -1, pw: null, tgt: -1, hops: 0, hit: new Set() }); }

  // ---- the boss: one health pool, shared by the whole room ----
  enterBoss() { const d = LEVELS[this.level].boss, max = R(d.hp * BAL.bossHp(this.n)); const [sx, sz] = this.site; const b: Boss = { id: this.id(), type: d.id, x: sx, y: d.y + 34, z: sz, vy: 0, yaw: 0, hp: max, max, dmg: d.dmg * BAL.enemyDmg(this.n), speed: d.speed, r: d.r, h: d.r * 2, boss: true, state: 'intro', t: 3.4, cd: 0, tgt: -1, re: 0, stun: 0, slow: 0, burn: 0, burnBy: -1, bt: 0, kx: 0, kz: 0, lift: 0, dead: false, orbit: 1, dx: 0, dz: 0, def: d, shield: 0, shieldMax: 0, gates: 0, last: '', scaled: this.n }; this.mobs.push(b); this.boss = b; this.budget = 0; this.emit('boss', d.id); return b; }
  private haz(kind: number, x: number, z: number, a: number, t: number, dur: number, k = 1, o: Partial<Zone> = {}) { this.zones.push({ id: this.id(), kind, x, y: 0, z, a, b: 0, t, dur, age: 0, dmg: this.boss!.dmg * k, hit: new Set(), by: -1, pw: null, tick: 0, yaw: 0, pitch: 0, ...o }); }
  private runBoss() {
    const b = this.boss; if (!b || b.dead) return; if (b.scaled !== this.n) { const f = b.hp / b.max; b.scaled = this.n; b.max = R(b.def.hp * BAL.bossHp(this.n)); b.hp = b.max * f; b.dmg = b.def.dmg * BAL.enemyDmg(this.n); }
    this.budget = Math.min(b.max * BAL.bossMaxLoss * 1.5, this.budget + b.max * BAL.bossMaxLoss * DT); b.t -= DT; const home = b.def.y, ps = this.up().sort((p, q) => d3(p, b.x, b.y, b.z) - d3(q, b.x, b.y, b.z)), p = ps[0], fly = b.def.id === 'vritra';
    if (b.state === 'intro') { b.y += (home - b.y) * Math.min(1, DT * 2.6); if (b.t < 1.9 && b.t + DT >= 1.9) this.emit('slam', R(b.x * Q), 0, R(b.z * Q)); if (b.t <= 0) { b.state = 'move'; b.t = 1; } return; }
    const g = BAL.gates[b.gates]; if (g !== undefined && b.hp <= b.max * g + .5) { b.gates++; b.state = 'gate'; b.t = 2.1; b.stun = 0; b.shield = 0; this.emit('roar', b.id, b.gates); this.adds(); this.haz(2, b.x, b.z, 32, .8, 1.5, .8, { st: STYLE.roar }); return; }
    if (b.state === 'gate') { b.y += (home - b.y) * DT * 3; if (b.t <= 0) { b.state = 'move'; b.t = .6; } return; } if (b.stun > 0) { b.stun -= DT; b.state = 'move'; b.t = Math.max(b.t, .4); b.y += (home * .7 - b.y) * DT * 3; return; }
    if (b.state === 'dash') { this.smash(b.x, b.y, b.z, b.r + .4, 9); b.x += b.dx * DT; b.z += b.dz * DT; b.y += (2.4 - b.y) * DT * 7; for (const q of ps) if (d3(q, b.x, b.y - .9, b.z) < b.r + .6) this.hurt(q, b.dmg * 1.1, b.x - b.dx, b.z - b.dz, 16); if (b.t <= 0 || Math.hypot(b.x - this.site[0], b.z - this.site[1]) > PLAZA + 6) { const m = b.last as Move; if (m === 'charge') this.haz(0, b.x, b.z, 8, .35, .25, .9, { st: STYLE.smash }); if (m === 'claw') for (const i of [-1, 0, 1]) this.haz(1, b.x, b.z, 34, .75, .3, .9, { y: 1.2, b: 1.1, yaw: Math.atan2((ps[0]?.x ?? b.x) - b.x, (ps[0]?.z ?? b.z) - b.z) + i * .3, st: STYLE.claw }); this.rest(b); } return; }
    if (b.state === 'dashwind') { if (b.t <= 0) { b.state = 'dash'; b.t = 1.15; this.emit('dash', b.id); } return; }
    if (b.state === 'blink') { if (b.t <= 0) { const q = ps[(this.rnd() * ps.length) | 0]; if (q) { const a = this.rnd() * 6.28; b.x = clamp(q.x + Math.sin(a) * 7, this.site[0] - PLAZA, this.site[0] + PLAZA); b.z = clamp(q.z + Math.cos(a) * 7, this.site[1] - PLAZA, this.site[1] + PLAZA); } this.emit('blink', R(b.x * Q), R(b.y * Q), R(b.z * Q)); this.haz(0, b.x, b.z, 7, .8, .25, 1, { st: STYLE.illusion }); b.state = 'cast'; b.t = 1; } return; }
    if (b.state === 'cast') { if (b.t <= 0) this.rest(b); return; } if (!p) return;
    const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1, ty = Math.atan2(dx, dz), sp = b.speed * (1 + .16 * b.gates) * (b.slow > 0 ? .75 : 1); b.yaw += clamp(((ty - b.yaw + 9.4248) % 6.2832) - 3.1416, -2.4 * DT, 2.4 * DT);
    if (fly) { const a = this.time * .55, wx = this.site[0] + Math.sin(a) * 15, wz = this.site[1] + Math.cos(a) * 15; b.x += clamp(wx - b.x, -1, 1) * sp * DT; b.z += clamp(wz - b.z, -1, 1) * sp * DT; b.y += (home + Math.sin(this.time) * 1.5 + Math.min(14, p.y * .5) - b.y) * DT * 1.5; } else { if (d > 6) { b.x += dx / d * sp * DT; b.z += dz / d * sp * DT; } b.y += (home + Math.min(b.def.id === 'indrajit' ? 16 : 0, p.y * .7) - b.y) * DT * 1.6; } const [hx, hz] = this.site, q = Math.hypot(b.x - hx, b.z - hz); if (q > PLAZA) { b.x = hx + (b.x - hx) * PLAZA / q; b.z = hz + (b.z - hz) * PLAZA / q; }
    if (b.t <= 0) { const o = b.def.moves.filter(([m]) => m !== b.last && !(m === 'guard' && (b.gates === 0 || b.shield > 0)) && !(m === 'pralaya' && b.gates === 0) && !(m === 'horde' && this.mobs.length > 2 + this.n * .5) && !((m === 'roar' || m === 'smash' || m === 'gore') && ps.every(p => p.y > 5))); let r = this.rnd() * o.reduce((s, q) => s + q[1], 0); const mv = (o.find(q => (r -= q[1]) <= 0) ?? o[0])[0]; b.last = mv; this.bossMove(mv, b, ps); }
  }
  private rest(b: Boss) { b.state = 'move'; b.dx = b.dz = 0; b.t = b.def.rest * (1 - .18 * b.gates) * BAL.bossRest(this.n); }
  private bossMove(mv: Move, b: Boss, ps: Player[]) {
    const n = this.n, g = b.gates, quick = 1 - .1 * g; b.state = 'cast'; b.t = 1.3; this.emit('cast', b.id, mv); const any = () => ps[(this.rnd() * ps.length) | 0];
    const near = ps[0], face = (q: { x: number; z: number }) => (b.yaw = Math.atan2(q.x - b.x, q.z - b.z)), lead = (q: Player, k = .4) => ({ x: q.x + q.vx * k, z: q.z + q.vz * k, y: q.y > 3 ? q.y - 1 : 0 });
    switch (mv) {
      // ---- running at you: Demonic Charge, Void Claw, Maya Shield ----
      case 'charge': case 'claw': case 'maya': { const q = any(), l = Math.hypot(q.x - b.x, q.z - b.z) || 1, sp = mv === 'claw' ? 42 : 34; b.dx = (q.x - b.x) / l * sp; b.dz = (q.z - b.z) / l * sp; b.yaw = Math.atan2(b.dx, b.dz); b.state = 'dashwind'; b.t = .95 * quick; if (mv === 'maya') b.shield = b.shieldMax = R(b.max * .03); this.haz(3, b.x, b.z, 40, b.t, .1, 0, { b: b.r, yaw: b.yaw, st: STYLE[mv] }); break; }
      // ---- the ground breaks: Titan Smash, Horn Gore ----
      case 'smash': { const q = lead(near, .3), l = Math.hypot(q.x - b.x, q.z - b.z) || 1, r = Math.min(l, 9), x = b.x + (q.x - b.x) / l * r, z = b.z + (q.z - b.z) / l * r; face(q); b.t = 1.7; this.haz(0, x, z, 9, 1.05 * quick, .25, 1.3, { st: STYLE.smash }); this.haz(2, x, z, 30, 1.1 * quick, 1.6, .8, { st: STYLE.smash }); break; }
      case 'gore': { const k = 1 + g; b.t = 2; for (let j = 0; j < k; j++) { const q = lead(j ? any() : near), w = Math.atan2(q.x - b.x, q.z - b.z); if (!j) face(q); for (let i = 0; i < 8; i++) this.haz(0, b.x + Math.sin(w) * (5 + i * 4), b.z + Math.cos(w) * (5 + i * 4), 2.9, .8 * quick + i * .09 + j * .3, .25, 1.05, { st: STYLE.gore, yaw: w }); } break; }
      // ---- from the sky: tridents of light, falling stars, burning conches, lightning ----
      case 'trident': case 'stars': case 'fury': { const c = (mv === 'fury' ? 7 : 5) + g * 2 + Math.ceil(n * 1.1), r = mv === 'fury' ? 3 : mv === 'stars' ? 4.6 : 3.4; b.t = 2; for (let i = 0; i < c; i++) { const q = ps[i % (ps.length + 2)], w = q ? lead(q, .35 + (i / c) * .5) : { x: this.site[0] + this.rr(-PLAZA, PLAZA) * .8, z: this.site[1] + this.rr(-PLAZA, PLAZA) * .8, y: 0 }; this.haz(0, w.x + (i >= ps.length ? this.rr(-5, 5) : 0), w.z + (i >= ps.length ? this.rr(-5, 5) : 0), r, 1.1 * quick + i * (mv === 'fury' ? .11 : .15), .25, 1, { y: w.y, st: STYLE[mv] }); } break; }
      case 'illusion': { b.state = 'blink'; b.t = .6; this.emit('blink', R(b.x * Q), R(b.y * Q), R(b.z * Q)); for (let i = 0; i < 6 + g * 2; i++) { const a = i / (6 + g * 2) * 6.283, q = near; this.haz(0, q.x + Math.sin(a) * 8, q.z + Math.cos(a) * 8, 3.2, 1.2 * quick + i * .07, .25, .9, { st: STYLE.illusion }); } break; }
      // ---- Cosmic Breath: a stream of star fire that sweeps ----
      case 'breath': { const q = any(), l = Math.hypot(q.x - b.x, q.z - b.z), yaw = face(q), y = b.y + .8, dir = this.rnd() < .5 ? -1 : 1, sw = .6, k = 1 + (g > 0 ? 1 : 0) + (n >= 5 ? 1 : 0); b.t = quick + 1.6; for (let i = 0; i < k; i++) this.haz(1, b.x, b.z, 60, quick, 1.45, 1.05, { y, b: 1.3, yaw: yaw - sw * dir * .5 + i * 6.283 / k, pitch: i ? Math.atan2(1 - y, 16) : Math.atan2(q.y + 1 - y, l), tick: sw * dir, st: STYLE.breath }); break; }
      // ---- Dread Roar: rings to jump over ----
      case 'roar': b.t = 1.9; for (let i = 0; i <= Math.min(2, g + 0); i++) this.haz(2, b.x, b.z, 36, .9 * quick + i * .6, 1.7, 1, { st: STYLE.roar }); break;
      // ---- Phantom Barrage: every arm throws ----
      case 'barrage': { const w = 3 + g; b.t = .6 + w * .3; for (let k = 0; k < w; k++) this.after(.45 + k * .3, () => { if (b.dead || b.state === 'gate' || !this.up().length) return; const u = this.up(), q = u[(this.rnd() * u.length) | 0], c = 3 + Math.floor(n / 4); for (let i = 0; i < c; i++) this.bullet(b.x + (i - (c - 1) / 2) * .9, b.y + 1.5, b.z, q, 20, b.dmg * .7, 202 + (i + k) % 2, (i - (c - 1) / 2) * .16); this.emit('eshot', b.id); }); break; }
      // ---- Serpentine Bind: snakes of light hold you still for a moment ----
      case 'bind': b.t = 1.6; for (const q of ps.slice(0, 2 + g + Math.floor(n / 4))) { const w = lead(q, .3); this.haz(0, w.x, w.z, 3.2, 1.15 * quick, .3, .8, { y: w.y, st: STYLE.bind, hold: 1.5 }); } break;
      // ---- the end of an age: leave the circle ----
      case 'pralaya': { b.t = 4.4; this.haz(0, b.x, b.z, 17, 3.3, .35, 1.9, { st: STYLE.pralaya }); for (let i = 0; i < 4 + g + Math.ceil(n * .8); i++) { const q = lead(any(), .4); this.haz(0, q.x + this.rr(-4, 4), q.z + this.rr(-4, 4), 3, 1 + i * .3, .25, .7, { y: q.y, st: STYLE.stars }); } break; }
      case 'horde': this.adds(); b.t = 1.6; break; case 'guard': b.shield = b.shieldMax = R(b.max * .055); b.t = 1.3; this.emit('shield', b.id); break;
    }
  }
  private adds() { const a = this.boss!.def.adds, c = R(1 + this.n * .3); for (let i = 0; i < c; i++) this.after(.3 + i * .15, () => { if (this.boss && !this.boss.dead && this.mobs.length < BAL.maxAlive(this.n) + 2) this.spawn(a[i % a.length]); }); }

  // ---- kits, reviving and level flow ----
  private runHelp() {
    if (this.mode === 'wave' || this.mode === 'boss') { this.nextKit -= DT; if (this.nextKit <= 0) { this.nextKit = this.rr(...BAL.kitEvery) / (1 + .12 * (this.n - 1)); if (this.kits.length < 1 + Math.ceil(this.n / 3)) { const a = this.rnd() * 6.28, q = this.rr(4, PLAZA - 10), k = { id: this.id(), x: this.site[0] + Math.sin(a) * q, y: 0, z: this.site[1] + Math.cos(a) * q, ttl: BAL.kitTtl }; this.kits.push(k); this.emit('kit', R(k.x * Q), R(k.z * Q)); } } }
    for (const k of this.kits) { k.ttl -= DT; const w = this.up().filter(p => p.hp < BAL.hp && d3(p, k.x, k.y, k.z) < 2.2).sort((a, b) => d3(a, k.x, k.y, k.z) - d3(b, k.x, k.y, k.z))[0]; if (w && k.ttl > 0) { const h = Math.min(BAL.kitHeal, BAL.hp - w.hp); w.hp += h; w.stats.kits++; k.ttl = 0; this.emit('take', w.slot, R(h)); } } this.kits = this.kits.filter(k => k.ttl > 0);
    if (this.pv) return; const helped = new Set<number>(); for (const p of this.up()) { if (!p.rev || p.stun > 0) continue; const q = this.players.filter(q => q.on && q.ko && d3(p, q.x, q.y, q.z) < BAL.reviveRange).sort((a, b) => b.reviveT - a.reviveT)[0]; if (!q) continue; helped.add(q.slot); p.move = 'revive'; p.moveT = 0; p.moveLen = .15; q.reviveT += DT / BAL.reviveTime; if (q.reviveT >= 1) { q.ko = false; q.hp = BAL.reviveHp; q.inv = 2; q.reviveT = 0; q.move = ''; p.stats.revives++; this.emit('revive', q.slot, p.slot); } } for (const q of this.players) if (q.ko && !helped.has(q.slot)) q.reviveT = Math.max(0, q.reviveT - DT * .5);
  }
  // ---- players against players ----
  pv: { duel: boolean; size: number; /** seconds before the fighters may strike */ hold: number; left: number; score: [number, number]; rounds: [number, number]; round: number; end: number; gone: number; win: number } | null = null;
  /** begins a duel or a team battle in this world */
  versus(level: number, duel: boolean, size: number) { this.load(level); this.pv = { duel, size, hold: PVP.start, left: duel ? PVP.duelTime : PVP.teamTime, score: [0, 0], rounds: [0, 0], round: 1, end: 0, gone: 0, win: -1 }; this.mode = 'wave'; this.nextKit = 14; this.lineUp(); this.emit('round', 1); }
  private place(p: Player, k: number, n: number) { const s = p.team ? -1 : 1, x = (k - (n - 1) / 2) * 5; Object.assign(p, { x: this.site[0] + x, y: 0, z: this.site[1] + s * 20, vx: 0, vy: 0, vz: 0, fly: false, yaw: s > 0 ? Math.PI : 0, aimY: s > 0 ? Math.PI : 0 }); this.refresh(p); collide(this.boxes, p, .5, H); }
  private lineUp() { this.shots = []; this.zones = []; this.jobs = []; for (const t of [0, 1]) { const l = this.players.filter(p => p.team === t); l.forEach((p, i) => this.place(p, i, l.length)); } }
  private pvFlow(): Outcome {
    const v = this.pv!; if (this.mode === 'done') return null; if (v.hold > 0) { v.hold -= DT; for (const p of this.players) { p.inv = Math.max(p.inv, .1); p.press = p.press.filter(q => q.k === 'j'); } if (v.hold <= 0) this.emit('fight'); return null; }
    const here = [0, 1].map(t => this.players.filter(p => p.on && p.team === t)), alive = here.map(l => l.filter(p => !p.ko).length), over = (w: number): Outcome => { v.win = w; this.mode = 'done'; for (const p of this.players) if (!p.ko) { p.move = p.team === w ? 'cheer' : ''; p.moveT = 0; p.moveLen = 9; } return 'over'; };
    if (!here[0].length || !here[1].length) { v.gone += DT; if (v.gone > 12) return over(here[0].length ? 0 : 1); } else v.gone = 0;
    if (v.duel) {
      if (v.end > 0) { v.end -= DT; for (const p of this.players) p.inv = 1; if (v.end <= 0) { const w = v.rounds[0] >= PVP.rounds ? 0 : v.rounds[1] >= PVP.rounds ? 1 : -1; if (w >= 0) return over(w); v.round++; v.hold = PVP.start; v.left = PVP.duelTime; const keep = this.players.map(p => [p.ult, p.tf]); this.lineUp(); this.players.forEach((p, i) => { [p.ult, p.tf] = keep[i]; }); this.emit('round', v.round); } return null; }
      v.left -= DT; let w = -1; if (!alive[0] || !alive[1]) w = alive[0] ? 0 : 1; else if (v.left <= 0) { const h = here.map(l => l.reduce((a, p) => a + p.hp, 0)); w = h[0] >= h[1] ? 0 : 1; } if (w >= 0) { v.rounds[w]++; v.end = 2.8; this.emit('roundwin', w, v.rounds[0], v.rounds[1]); } return null;
    }
    v.left -= DT; for (const p of this.players) if (p.ko && p.on && p.resp <= 0) { const l = this.players.filter(q => q.team === p.team), u = p.ult, f = p.tf; this.place(p, l.indexOf(p), l.length); p.ult = u; p.tf = f; p.inv = 2.5; this.emit('back', p.slot); }
    const g = PVP.goal(v.size); if (v.score[0] >= g || v.score[1] >= g) return over(v.score[0] >= g ? 0 : 1); if (v.left <= 0) { if (v.score[0] !== v.score[1]) return over(v.score[0] > v.score[1] ? 0 : 1); const d = [0, 1].map(t => this.players.filter(p => p.team === t).reduce((a, p) => a + p.stats.dmg, 0)); return over(d[0] >= d[1] ? 0 : 1); } return null;
  }
  /** whoever strikes last becomes a giant and ends the fight with the ultimate; nobody else can act or be hurt */
  private runFin(): Outcome {
    const f = this.fin!, b = this.boss!, still: Input = { x: 0, z: 0, v: 0, boost: false }, was = f.t; f.t = was < 0 ? 0 : was + DT; const at = (s: number) => was < s && f.t >= s;
    if (was < 0) {
      const p = this.by(f.slot) ?? this.up().sort((a, c) => d3(a, b.x, b.y, b.z) - d3(c, b.x, b.y, b.z))[0] ?? this.players[0]; f.slot = p.slot; this.jobs = []; this.shots = []; this.zones = []; for (const m of this.mobs) if (!m.boss && !m.dead) { m.dead = true; this.emit('die', m.id, m.type, R(m.x * Q), R((m.y + 1) * Q), R(m.z * Q)); }
      let dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz); if (l < .5) { dx = 0; dz = 1; l = 1; } const [sx, sz] = this.site; if (Math.hypot(b.x + dx / l * FIN.far - sx, b.z + dz / l * FIN.far - sz) > PLAZA - 3) { dx = sx - b.x; dz = sz - b.z; l = Math.hypot(dx, dz) || 1; }
      p.x = b.x + dx / l * FIN.far; p.z = b.z + dz / l * FIN.far; p.y = 0; p.ground = true; p.fly = false; p.vx = p.vy = p.vz = 0; p.yaw = Math.atan2(b.x - p.x, b.z - p.z); p.giant = 99; p.hp = Math.max(p.hp, 1); b.yaw = p.yaw + Math.PI; b.state = 'doom'; b.stun = 0; b.shield = 0; f.land = FIN.cast + (p.hero.powers[ULT].cast ?? .2) / FIN.slow; this.play(p, 'cheer', FIN.cast); for (const q of this.players) { q.press = []; q.force = q.stun = 0; q.dashP = null; q.slamming = false; if (q !== p && q.move !== 'ko') q.move = ''; }
      this.emit('finish', b.id, p.slot, R(p.x * Q), 0, R(p.z * Q), R(b.x * Q), R(b.y * Q), R(b.z * Q), R(f.land * 100));
    }
    const p = this.by(f.slot);
    if (p && at(FIN.cast)) { const w = p.hero.powers[ULT], beam = w.shape === 'beam', h = p.y + 1.3 * GIANT, ty = beam ? b.y : 1; this.play(p, w.move, 4); this.emit('pw', p.slot, ULT, R(p.x * Q), 0, R(p.z * Q), R(b.x * Q), R(ty * Q), R(b.z * Q)); if (beam || w.shape === 'zone') this.zones.push({ id: this.id(), kind: 4 + p.hn, x: beam ? p.x : b.x, y: beam ? h : 0, z: beam ? p.z : b.z, a: beam ? FIN.far + 4 : w.r, b: beam ? w.r : 0, t: beam ? f.land - FIN.cast : .3, dur: beam ? 2.2 : f.land - FIN.cast + 2.4, age: 0, dmg: 0, hit: new Set(), by: p.slot, pw: w, tick: 0, yaw: p.yaw, pitch: beam ? Math.atan2(b.y - h, FIN.far) : 0 }); }
    if (p && at(f.land)) { this.emit('area', p.hn, ULT, R(b.x * Q), Q, R(b.z * Q), R(Math.min(17, p.hero.powers[ULT].r) * Q)); this.smash(b.x, 2, b.z, 17, 170); }
    for (const q of this.players) { q.inv = 1; q.press = []; q.moveT += DT; if (q.move && !q.ko && q.moveT > q.moveLen) q.move = ''; if (q.ko) q.move = 'ko'; if (q.on) stepBody(q, still, 0, this.boxes, DT); } this.runZones();
    if (f.t < f.land + FIN.fall) return null;
    this.fin = null; b.hp = 0; b.dead = true; this.totalKills++; if (p) p.stats.kills++; this.emit('bossdead', b.id, b.type, R(b.x * Q), R(b.y * Q), R(b.z * Q)); this.mobs = []; return this.flow();
  }
  load(level: number) { this.fin = null; this.pv = null; this.level = level; this.boxes = cityCopy(LEVELS[level].seed); this.broken.clear(); this.cracks.clear(); this.newBreak = false; this.mobs = []; this.shots = []; this.zones = []; this.kits = []; this.jobs = []; this.boss = null; this.wave = this.at = 0; this.mode = 'wait'; this.wt = 3; this.queue = []; this.nextKit = 6; this.players.forEach((p, i) => { const a = i * .628; Object.assign(p, { x: this.site[0] + Math.sin(a) * 6, y: 0, z: this.site[1] + 14 + Math.cos(a) * 4, vx: 0, vy: 0, vz: 0, fly: false, yaw: Math.PI, aimY: Math.PI }); this.refresh(p); }); this.emit('level', level); }
  private refresh(p: Player) { Object.assign(p, { hp: BAL.hp, ko: false, cds: Array(POWERS).fill(0), guard: 0, rage: 0, giant: 0, tap: 0, form: 0, resp: 0, imm: 0, slowT: 0, burnT: 0, ache: 0, stam: BAL.stamina, inv: 2, stun: 0, force: 0, dashP: null, slamming: false, reviveT: 0, move: '', press: [] }); }
  get remaining() { return this.queue.length + this.mobs.filter(m => !m.boss).length; }
  private startWave() { const k = BAL.enemyCount(this.n); this.queue = Object.entries(LEVELS[this.level].waves[this.wave]).flatMap(([t, c]) => Array(Math.max(1, R(c * k))).fill(t)); for (let i = this.queue.length - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0; [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; } this.mode = 'wave'; this.drip = 0; this.emit('wave', this.wave + 1); }
  private flow(): Outcome {
    if (this.mode === 'done') return null; if (this.players.some(p => p.on) && !this.up().length) { this.mode = 'done'; return 'defeat'; }
    if (this.mode === 'wait' || this.mode === 'rest') { const [sx, sz] = this.site, here = this.up().some(p => Math.hypot(p.x - sx, p.z - sz) < 48); if (here || this.wt > 3) this.wt -= DT; else this.wt = Math.max(this.wt - DT * .1, .5); if (here && this.wt > 3) this.wt = 3; if (this.wt <= 0) { if (this.wave < 3) this.startWave(); else { this.mode = 'boss'; this.enterBoss(); } } return null; }
    if (this.mode === 'wave') { this.drip -= DT; if (this.queue.length && this.drip <= 0 && this.mobs.length < BAL.maxAlive(this.n)) { this.spawn(this.queue.pop()!); this.drip = .5 / (1 + .15 * (this.n - 1)); } if (!this.remaining) { this.wave++; this.mode = 'rest'; this.at = this.wave; this.wt = 45; this.emit('rest', this.wave); } return null; }
    if (this.boss?.dead) { for (const m of this.mobs) if (!m.boss && !m.dead) { m.dead = true; this.emit('die', m.id, m.type, R(m.x * Q), R(m.y * Q), R(m.z * Q)); } this.shots = []; this.zones = []; this.mode = 'done'; for (const p of this.players) { this.refresh(p); p.move = 'cheer'; p.moveLen = 9; p.moveT = 0; } return 'clear'; } return null;
  }
  step(): Outcome {
    this.tick++; this.time += DT; const due = this.jobs.filter(j => j.at <= this.time); if (due.length) { this.jobs = this.jobs.filter(j => j.at > this.time); due.forEach(j => j.f()); }
    if (this.fin) return this.runFin();
    this.runPlayers(); this.runMobs(); this.runBoss(); this.runShots(); this.runZones(); this.mobs = this.mobs.filter(m => !m.dead); this.runHelp(); return this.pv ? this.pvFlow() : this.flow();
  }
  snapshot(): Snap {
    const b = this.boss, ev = this.events; this.events = []; const wr = this.broken.size && (this.newBreak || this.tick % 30 < 2) ? [...this.broken].flat() : undefined; this.newBreak = false; const ang = (a: number) => R((((a % 6.2832) + 6.2832) % 6.2832) * 100), ST: Record<string, number> = { move: 0, wind: 1, act: 2, cast: 1, dashwind: 1, dash: 2, intro: 4, gate: 5, doom: 6, blink: 9 };
    return { t: 's', ...(wr ? { wr } : {}), ...(this.pv ? { pv: { a: this.pv.duel ? this.pv.rounds[0] : this.pv.score[0], b: this.pv.duel ? this.pv.rounds[1] : this.pv.score[1], t: Math.max(0, Math.ceil(this.pv.left)), r: this.pv.round, goal: this.pv.duel ? PVP.rounds : PVP.goal(this.pv.size), duel: this.pv.duel } } : {}), k: this.tick, lv: this.level, left: this.remaining, wave: this.wave, mode: this.mode, st: [R(this.site[0]), R(this.site[1])],
      p: this.players.filter(p => p.on).map(p => [p.slot, R(p.x * Q), R(p.y * Q), R(p.z * Q), ang(p.yaw), MOVES.indexOf(p.ko ? 'ko' : p.move || (!p.ground && !p.fly ? 'air' : '')), R(p.moveT * 30), R(p.hp), (p.inv > 0 && !(this.pv && this.pv.hold > 0) ? 1 : 0) | (p.force > 0 || p.stun > 0 ? 2 : 0) | (p.fly ? 4 : 0) | (p.ko ? 8 : 0) | (p.guard > 0 ? 16 : 0) | (p.rage > 0 ? 32 : 0) | (p.giant > 0 ? 64 : 0) | (p.form > 0 ? 128 : 0), R(p.reviveT * 100), R(p.stam), Math.floor(p.ult), ...p.cds.map(c => Math.ceil(c * 10)), Math.floor(p.tf), Math.max(0, Math.ceil(p.form * 10)), p.team]),
      e: this.mobs.filter(m => !m.boss).map(m => [m.id, m.type, R(m.x * Q), R(m.y * Q), R(m.z * Q), ang(m.yaw), m.stun > 0 ? 3 : ST[m.state] ?? 0, Math.ceil(m.hp / m.max * 100), (m.slow > 0 ? 1 : 0) | (m.burn > 0 ? 2 : 0) | (m.lift > 0 ? 4 : 0)]),
      q: this.shots.map(s => [s.id, s.kind, R(s.x * Q), R(s.y * Q), R(s.z * Q), ang(Math.atan2(s.vx, s.vz))]), h: this.zones.map(z => [z.id, z.kind, R(z.x * Q), R(z.y * Q), R(z.z * Q), R(z.a * Q), z.kind === 1 || z.kind === 3 || z.pw?.shape === 'beam' || z.v ? ang(z.yaw) : 0, R(Math.max(0, z.t) * 30), Math.min(100, R(z.age / z.dur * 100)), R(z.b * Q), R(z.pitch * 100), z.pw ? 1 + HEROES[z.kind - 4].powers.indexOf(z.pw) : z.st ?? 0]),
      kits: this.kits.map(k => [k.id, R(k.x * Q), R(k.y * Q), R(k.z * Q), R(k.ttl * 10)]), boss: b && !b.dead ? { id: b.id, k: b.type, x: R(b.x * Q), y: R(b.y * Q), z: R(b.z * Q), w: ang(b.yaw), a: b.stun > 0 ? 3 : ST[b.state] ?? 0, hp: Math.ceil(b.hp), max: b.max, sh: b.shieldMax ? R(b.shield / b.shieldMax * 100) : 0, inv: b.state === 'gate' || b.state === 'intro' ? 1 : 0 } : null, ev };
  }
}
