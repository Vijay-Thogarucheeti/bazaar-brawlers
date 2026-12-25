import { HEROES, LEVELS, MAX_PLAYERS, SNAP_EVERY, TICK } from '../shared/data';
import { ClientMsg, ErrCode, Phase, ServerMsg, SHOUTS, StatRow } from '../shared/net';
import { newStats, Sim, Stats } from './Sim';

export interface Seat { slot: number; token: string; name: string; hero: string | null; on: boolean; offAt: number; stats: Stats; msgs: number; /** when this person last spoke, so nobody can flood the chat */ said?: number }
export interface RoomIO {
  send(slot: number, text: string): void;
  broadcast(text: string): void;
  /** Start or stop the 30-per-second game clock. */ clock(on: boolean): void;
  save(): void;
}
export interface Saved { code: string; phase: Phase; level: number; host: number; dup: boolean; seats: Omit<Seat, 'msgs'>[]; end: string | null }

const SEAT_HOLD_LOBBY = 45_000, SEAT_HOLD_GAME = 180_000, IDLE_LIMIT = 10 * 60_000;
const add = (a: Stats, b: Stats): Stats => ({ dmg: a.dmg + b.dmg, kills: a.kills + b.kills, kos: a.kos + b.kos, revives: a.revives + b.revives, kits: a.kits + b.kits });

/** Seats, host, hero picks and game phases for one room. Knows nothing about Cloudflare. */
export class Room {
  code = ''; phase: Phase = 'lobby'; level = 0; host = -1; dup = false;
  seats: Seat[] = []; sim: Sim | null = null;
  private end: string | null = null; private endAt = 0; private ticks = 0; private lastInput = Date.now(); private startedAt = 0; private kills = 0;
  constructor(private io: RoomIO) {}

  // ---- joining and leaving ----
  join(token: string, name: string): Seat | { err: ErrCode; msg: string } {
    name = name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Player';
    let s = this.seats.find(s => s.token === token);
    if (s) { s.name = name; return s; }
    if (this.seats.length >= MAX_PLAYERS) {
      const gone = this.seats.filter(s => !s.on && Date.now() - s.offAt > 15_000).sort((a, b) => a.offAt - b.offAt)[0];
      if (!gone) return { err: 'full', msg: 'This room already has 10 players. Ask the host to start another one.' };
      this.drop(gone);
    }
    let slot = 0; while (this.seats.some(s => s.slot === slot)) slot++;
    s = { slot, token, name, hero: null, on: false, offAt: Date.now(), stats: newStats(), msgs: 0 };
    this.seats.push(s); this.seats.sort((a, b) => a.slot - b.slot);
    return s;
  }
  connected(slot: number) {
    const s = this.seat(slot); if (!s) return;
    const back = !s.on && s.hero !== null; s.on = true; this.lastInput = Date.now();
    if (!this.seat(this.host)?.on) this.host = slot;
    this.io.send(slot, JSON.stringify({ t: 'welcome', you: slot, code: this.code } satisfies ServerMsg));
    if (this.phase !== 'lobby' && !this.sim && this.phase !== 'victory') this.loadLevel(); // server restarted mid-game: replay this level
    this.sim?.setConnected(slot, true);
    this.pushRoom(); this.note(`${s.name} ${back ? 'is back' : 'joined'}`);
    if (this.end && this.phase !== 'playing' && this.phase !== 'lobby') this.io.send(slot, this.end);
    this.setClock(); this.io.save();
  }
  disconnected(slot: number) {
    const s = this.seat(slot); if (!s || !s.on) return;
    s.on = false; s.offAt = Date.now(); this.sim?.setConnected(slot, false);
    this.note(`${s.name} lost connection`); this.passHost(); this.pushRoom(); this.setClock(); this.io.save();
  }
  leave(slot: number) {
    const s = this.seat(slot); if (!s) return;
    this.drop(s); this.note(`${s.name} left`); this.passHost(); this.pushRoom(); this.setClock(); this.io.save();
  }
  private drop(s: Seat) { this.seats = this.seats.filter(x => x !== s); this.sim?.removePlayer(s.slot); }
  /** Give up seats of people who have been gone too long. Returns true while anyone is still seated. */
  sweep() {
    const hold = this.phase === 'lobby' ? SEAT_HOLD_LOBBY : SEAT_HOLD_GAME, now = Date.now();
    const gone = this.seats.filter(s => !s.on && now - s.offAt >= hold);
    if (gone.length) { gone.forEach(s => this.drop(s)); this.passHost(); this.pushRoom(); this.io.save(); }
    return this.seats.length > 0;
  }
  get anyoneOff() { return this.seats.some(s => !s.on); }
  private seat(slot: number) { return this.seats.find(s => s.slot === slot); }
  private passHost() {
    if (this.seat(this.host)?.on) return;
    const next = this.seats.find(s => s.on);
    if (next) { this.host = next.slot; this.note(`${next.name} is now the host`); }
  }

  // ---- messages from players ----
  message(slot: number, raw: string) {
    const s = this.seat(slot);
    if (!s || !s.on || raw.length > 700 || ++s.msgs > 90) return; // 90 a second is far above honest play
    let m: ClientMsg; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const p = this.phase === 'playing' ? this.sim : undefined;
    this.lastInput = Date.now();
    switch (m.t) {
      case 'i': case 'b': p?.input(slot, m); return;
      case 'hero': return this.pickHero(s, String(m.h));
      case 'dup': if (slot === this.host && this.phase === 'lobby') { this.dup = !!m.v; if (!this.dup) this.clearDuplicates(); this.pushRoom(); this.io.save(); } return;
      case 'start': if (slot === this.host && this.phase === 'lobby') this.start(); return;
      case 'next': if (slot === this.host) this.advance(); return;
      case 'again': if (slot === this.host && (this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'clear')) this.toLobby(); return;
      case 'leave': return this.leave(slot);
      case 'say': { const text = String(m.m).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 100); if (text && this.maySpeak(s)) this.io.broadcast(JSON.stringify({ t: 'say', s: slot, m: text } satisfies ServerMsg)); return; }
      case 'shout': { const q = Number(m.q) | 0; if (SHOUTS[q] && this.maySpeak(s)) this.io.broadcast(JSON.stringify({ t: 'say', s: slot, m: SHOUTS[q], q } satisfies ServerMsg)); return; }
    }
  }
  private maySpeak(s: Seat) { const now = Date.now(); if (now - (s.said ?? 0) < 600) return false; s.said = now; return true; }
  private pickHero(s: Seat, id: string) {
    if (!HEROES.some(h => h.id === id)) return;
    const inGame = this.phase !== 'lobby';
    if (inGame && s.hero) return; // heroes are locked once the fight has begun
    if (!this.dup && this.seats.some(o => o !== s && o.hero === id)) { this.io.send(s.slot, JSON.stringify({ t: 'note', msg: 'Someone already picked that hero' })); this.pushRoom(); return; }
    s.hero = id;
    if (inGame && this.sim) { this.sim.addPlayer(s.slot, id); this.note(`${s.name} jumped into the fight`); }
    this.pushRoom(); this.io.save();
  }
  private clearDuplicates() { const seen = new Set<string>(); for (const s of this.seats) if (s.hero) { if (seen.has(s.hero)) s.hero = null; else seen.add(s.hero); } }

  // ---- game flow ----
  private start() {
    const ready = this.seats.filter(s => s.on && s.hero);
    if (!ready.length) { this.io.send(this.host, JSON.stringify({ t: 'note', msg: 'Pick a hero first' })); return; }
    this.level = 0; this.kills = 0; this.startedAt = Date.now(); this.seats.forEach(s => (s.stats = newStats())); this.sim = null;
    this.loadLevel();
  }
  private loadLevel() {
    const old = this.sim; if (old) this.bank(old);
    this.sim = new Sim(); if (old) this.sim.tick = old.tick;
    for (const s of this.seats) if (s.hero) { this.sim.addPlayer(s.slot, s.hero); if (!s.on) this.sim.setConnected(s.slot, false); }
    this.sim.load(this.level);
    this.phase = 'playing'; this.end = null; this.lastInput = Date.now();
    this.pushRoom(); this.setClock(); this.io.save();
  }
  /** Move a finished level's numbers into the running totals. */
  private bank(sim: Sim) {
    for (const p of sim.players) { const s = this.seat(p.slot); if (s) s.stats = add(s.stats, p.stats); p.stats = newStats(); }
    this.kills += sim.totalKills; sim.totalKills = 0;
  }
  private advance() {
    if (this.phase === 'clear') { this.level++; this.loadLevel(); }
    else if (this.phase === 'defeat') this.loadLevel();
  }
  private toLobby() { this.phase = 'lobby'; this.level = 0; this.sim = null; this.end = null; this.pushRoom(); this.setClock(); this.io.save(); }

  private finish(kind: 'clear' | 'defeat' | 'victory') {
    const up = new Set(this.sim!.players.filter(p => p.on && !p.ko).map(p => p.slot));
    this.bank(this.sim!);
    const stats: StatRow[] = this.seats.filter(s => s.hero).map(s => ({ s: s.slot, name: s.name, hero: s.hero!, dmg: Math.round(s.stats.dmg), kills: s.stats.kills, kos: s.stats.kos, revives: s.stats.revives, kits: s.stats.kits, up: up.has(s.slot) }));
    const auto = kind === 'clear' ? 25 : kind === 'defeat' ? 12 : 0;
    this.phase = kind; this.endAt = Date.now() + auto * 1000;
    this.end = JSON.stringify({ t: 'end', kind, level: this.level, stats, kills: this.kills, dmg: stats.reduce((a, b) => a + b.dmg, 0), secs: Math.round((Date.now() - this.startedAt) / 1000), auto } satisfies ServerMsg);
    this.pushRoom(); this.io.broadcast(this.end); this.setClock(); this.io.save();
  }

  /** One fixed simulation step. */
  tick() {
    if (++this.ticks % TICK === 0) {
      this.seats.forEach(s => (s.msgs = 0));
      if (Date.now() - this.lastInput > IDLE_LIMIT) { this.toLobby(); this.note('Back to the lobby: nobody was playing'); return; }
    }
    if ((this.phase === 'clear' || this.phase === 'defeat') && Date.now() > this.endAt) return this.advance();
    if (this.phase !== 'playing' || !this.sim) return;
    const out = this.sim.step();
    if (this.ticks % SNAP_EVERY === 0 || out) this.io.broadcast(JSON.stringify(this.sim.snapshot()));
    if (out === 'defeat') this.finish('defeat');
    else if (out === 'clear') this.finish(this.level === LEVELS.length - 1 ? 'victory' : 'clear');
  }
  private setClock() { this.io.clock(this.seats.some(s => s.on) && (this.phase === 'playing' || this.phase === 'clear' || this.phase === 'defeat')); }

  // ---- telling everyone ----
  private note(msg: string) { this.io.broadcast(JSON.stringify({ t: 'note', msg } satisfies ServerMsg)); }
  private pushRoom() {
    this.io.broadcast(JSON.stringify({ t: 'room', phase: this.phase, level: this.level, host: this.host, dup: this.dup, seats: this.seats.map(s => ({ s: s.slot, name: s.name, hero: s.hero, on: s.on })) } satisfies ServerMsg));
  }

  // ---- surviving a server restart ----
  toJSON(): Saved { return { code: this.code, phase: this.phase, level: this.level, host: this.host, dup: this.dup, end: this.end, seats: this.seats.map(({ msgs, said, ...s }) => s) }; }
  restore(d: Saved) { this.code = d.code; this.phase = d.phase; this.level = d.level; this.host = d.host; this.dup = d.dup; this.end = d.end; this.seats = d.seats.map(s => ({ ...s, msgs: 0 })); this.endAt = Date.now() + 15_000; this.startedAt = Date.now(); }
}
