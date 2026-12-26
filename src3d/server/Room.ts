import { CPU_LEVELS, GameMode, HEROES, LEVELS, MAX_PLAYERS, SNAP_EVERY, STORY, TICK } from '../shared/data';
import { ClientMsg, ErrCode, Phase, ServerMsg, Setup, SHOUTS, StatRow } from '../shared/net';
import { Cpu } from './Cpu';
import { newStats, Sim, Stats } from './Sim';

export interface Seat { slot: number; token: string; name: string; hero: string | null; on: boolean; offAt: number; stats: Stats; msgs: number; /** when this person last spoke, so nobody can flood the chat */ said?: number; team?: number }
export interface RoomIO {
  send(slot: number, text: string): void;
  broadcast(text: string): void;
  /** Start or stop the 30-per-second game clock. */ clock(on: boolean): void;
  save(): void;
}
export interface Saved { code: string; phase: Phase; level: number; host: number; dup: boolean; seats: Omit<Seat, 'msgs'>[]; end: string | null; set?: Setup }

const SEAT_HOLD_LOBBY = 45_000, SEAT_HOLD_GAME = 180_000, IDLE_LIMIT = 10 * 60_000;
const add = (a: Stats, b: Stats): Stats => ({ dmg: a.dmg + b.dmg, kills: a.kills + b.kills, kos: a.kos + b.kos, revives: a.revives + b.revives, kits: a.kits + b.kits });

/** Seats, host, hero picks and game phases for one room. Knows nothing about Cloudflare. */
export class Room {
  code = ''; phase: Phase = 'lobby'; level = 0; host = -1; dup = false;
  seats: Seat[] = []; sim: Sim | null = null; set: Setup = { mode: 'story', size: 2, world: 3, cpu: 1 }; /** fighters played by the computer */ bots: { slot: number; hero: string; name: string; team: number; stats: Stats }[] = []; private cpu: Cpu | null = null;
  private end: string | null = null; private endAt = 0; private ticks = 0; private lastInput = Date.now(); private startedAt = 0; private kills = 0;
  constructor(private io: RoomIO) {}

  // ---- joining and leaving ----
  join(token: string, name: string): Seat | { err: ErrCode; msg: string } {
    name = name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Player';
    let s = this.seats.find(s => s.token === token);
    if (s) { s.name = name; return s; }
    if (this.set.mode === 'duel' && this.seats.length >= 2) return { err: 'full', msg: 'A duel is for two players, and both places are taken.' };
    if (this.seats.length >= MAX_PLAYERS) {
      const gone = this.seats.filter(s => !s.on && Date.now() - s.offAt > 15_000).sort((a, b) => a.offAt - b.offAt)[0];
      if (!gone) return { err: 'full', msg: 'This room already has 10 players. Ask the host to start another one.' };
      this.drop(gone);
    }
    let slot = 0; while (this.seats.some(s => s.slot === slot) || this.bots.some(b => b.slot === slot)) slot++; if (slot >= MAX_PLAYERS) { const b = this.bots[this.bots.length - 1]; slot = b.slot; this.dropBot(b); }
    s = { slot, token, name, hero: null, on: false, offAt: Date.now(), stats: newStats(), msgs: 0, team: this.smaller() };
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
  private smaller() { const n = [0, 1].map(t => this.seats.filter(s => (s.team ?? 0) === t).length); return n[0] <= n[1] ? 0 : 1; }
  private dropBot(b: { slot: number }) { this.bots = this.bots.filter(x => x !== b); this.sim?.removePlayer(b.slot); }
  /** the host chooses the kind of game */
  private setup(m: { m?: string; n?: number; w?: number; c?: number }) { const s = this.set, i = (v: unknown, a: number, b: number, d: number) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v as number))) : d); if (m.m === 'story' || m.m === 'duel' || m.m === 'team') s.mode = m.m as GameMode; s.size = i(m.n, 1, 5, s.size); s.world = i(m.w, 0, LEVELS.length - 1, s.world); s.cpu = i(m.c, 0, CPU_LEVELS.length - 1, s.cpu); if (s.mode === 'duel') this.seats.forEach((q, k) => (q.team = k % 2)); if (s.mode === 'story' && !this.dup) this.clearDuplicates(); this.pushRoom(); this.io.save(); }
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
      case 'setup': if (slot === this.host && this.phase === 'lobby') this.setup(m); return;
      case 'side': if (this.phase === 'lobby' && this.set.mode === 'team') { const t = 1 - (s.team ?? 0); if (this.seats.filter(q => (q.team ?? 0) === t).length < 5) { s.team = t; this.pushRoom(); this.io.save(); } } return;
      case 'start': if (slot === this.host && this.phase === 'lobby') this.start(); return;
      case 'next': if (slot === this.host) this.advance(); return;
      case 'again': if (slot === this.host && (this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'clear' || this.phase === 'over')) this.toLobby(); return;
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
    if (!this.dup && this.set.mode === 'story' && this.seats.some(o => o !== s && o.hero === id)) { this.io.send(s.slot, JSON.stringify({ t: 'note', msg: 'Someone already picked that hero' })); this.pushRoom(); return; }
    s.hero = id;
    if (inGame && this.sim) { if (this.set.mode !== 'story') { const all = (t: number) => this.sim!.players.filter(p => p.team === t).length, men = (t: number) => this.seats.filter(q => q !== s && q.hero && q.team === t).length; s.team = all(0) !== all(1) ? (all(0) < all(1) ? 0 : 1) : men(0) <= men(1) ? 0 : 1; const b = this.bots.find(q => q.team === s.team); if (b && all(s.team) >= (this.sim.pv?.size ?? 5)) this.dropBot(b); } const p = this.sim.addPlayer(s.slot, id); if (this.sim.pv) { p.team = s.team ?? 0; p.z = this.sim.site[1] + (p.team ? -20 : 20); } this.note(`${s.name} jumped into the fight`); }
    this.pushRoom(); this.io.save();
  }
  private clearDuplicates() { const seen = new Set<string>(); for (const s of this.seats) if (s.hero) { if (seen.has(s.hero)) s.hero = null; else seen.add(s.hero); } }

  // ---- game flow ----
  private start() {
    const ready = this.seats.filter(s => s.on && s.hero);
    if (!ready.length) { this.io.send(this.host, JSON.stringify({ t: 'note', msg: 'Pick a hero first' })); return; }
    if (this.set.mode === 'duel' && ready.length > 2) { this.io.send(this.host, JSON.stringify({ t: 'note', msg: 'A duel is for 2 players. Choose Team battle for more.' })); return; }
    this.level = 0; this.kills = 0; this.startedAt = Date.now(); this.seats.forEach(s => (s.stats = newStats())); this.sim = null;
    this.loadLevel();
  }
  private loadLevel() {
    const old = this.sim; if (old) this.bank(old);
    this.sim = new Sim(); if (old) this.sim.tick = old.tick;
    for (const s of this.seats) if (s.hero) { this.sim.addPlayer(s.slot, s.hero); if (!s.on) this.sim.setConnected(s.slot, false); }
    this.bots = []; this.cpu = null; if (this.set.mode === 'story') this.sim.load(STORY[this.level]); else this.versus(this.sim);
    this.phase = 'playing'; this.end = null; this.lastInput = Date.now();
    this.pushRoom(); this.setClock(); this.io.save();
  }
  /** sets the two sides, and fills empty places with computer fighters */
  private versus(sim: Sim) {
    const duel = this.set.mode === 'duel', in_ = this.seats.filter(s => s.hero); if (duel) in_.forEach((s, i) => (s.team = i % 2)); const has = [0, 1].map(t => in_.filter(s => (s.team ?? 0) === t).length), size = duel ? 1 : Math.max(this.set.size, has[0], has[1]);
    for (const s of in_) { const p = sim.by(s.slot); if (p) p.team = s.team ?? 0; } const used = new Set(in_.map(s => s.hero)), free = HEROES.map(h => h.id).filter(h => !used.has(h)); for (let i = free.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [free[i], free[j]] = [free[j], free[i]]; }
    for (const t of [0, 1]) for (let i = has[t]; i < size; i++) { let slot = 0; while (this.seats.some(s => s.slot === slot) || this.bots.some(b => b.slot === slot)) slot++; if (slot >= MAX_PLAYERS) break; const hero = free.pop() ?? HEROES[(Math.random() * HEROES.length) | 0].id, b = { slot, hero, name: 'CPU ' + HEROES.find(h => h.id === hero)!.name, team: t, stats: newStats() }; this.bots.push(b); const p = sim.addPlayer(slot, hero); p.team = t; p.cpu = true; }
    sim.versus(this.set.world, duel, size); this.cpu = new Cpu(sim, this.set.cpu);
  }
  /** Move a finished level's numbers into the running totals. */
  private bank(sim: Sim) {
    for (const p of sim.players) { const s = this.seat(p.slot) ?? this.bots.find(b => b.slot === p.slot); if (s) s.stats = add(s.stats, p.stats); p.stats = newStats(); }
    this.kills += sim.totalKills; sim.totalKills = 0;
  }
  private advance() {
    if (this.phase === 'clear') { this.level++; this.loadLevel(); }
    else if (this.phase === 'defeat') this.loadLevel();
  }
  private toLobby() { this.phase = 'lobby'; this.level = 0; this.sim = null; this.bots = []; this.cpu = null; this.end = null; this.pushRoom(); this.setClock(); this.io.save(); }

  private finish(kind: 'clear' | 'defeat' | 'victory' | 'over') {
    const up = new Set(this.sim!.players.filter(p => p.on && !p.ko).map(p => p.slot));
    this.bank(this.sim!);
    const pv = this.sim!.pv, stats: StatRow[] = [...this.seats.filter(s => s.hero), ...this.bots].map(s => ({ s: s.slot, name: s.name, hero: s.hero!, dmg: Math.round(s.stats.dmg), kills: s.stats.kills, kos: s.stats.kos, revives: s.stats.revives, kits: s.stats.kits, up: pv ? (s.team ?? 0) === pv.win : up.has(s.slot) }));
    const auto = kind === 'clear' ? 25 : kind === 'defeat' ? 12 : 0;
    this.phase = kind; this.endAt = Date.now() + auto * 1000;
    this.end = JSON.stringify({ t: 'end', kind, level: pv ? this.set.world : STORY[this.level], ...(pv ? { win: pv.win, score: pv.duel ? pv.rounds : pv.score } : { next: STORY[this.level + 1] }), stats, kills: this.kills, dmg: stats.reduce((a, b) => a + b.dmg, 0), secs: Math.round((Date.now() - this.startedAt) / 1000), auto } satisfies ServerMsg);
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
    this.cpu?.step(); const out = this.sim.step();
    if (this.ticks % SNAP_EVERY === 0 || out) this.io.broadcast(JSON.stringify(this.sim.snapshot()));
    if (out === 'over') this.finish('over'); else if (out === 'defeat') this.finish('defeat');
    else if (out === 'clear') this.finish(this.level === STORY.length - 1 ? 'victory' : 'clear');
  }
  private setClock() { this.io.clock(this.seats.some(s => s.on) && (this.phase === 'playing' || this.phase === 'clear' || this.phase === 'defeat')); }

  // ---- telling everyone ----
  private note(msg: string) { this.io.broadcast(JSON.stringify({ t: 'note', msg } satisfies ServerMsg)); }
  private pushRoom() {
    this.io.broadcast(JSON.stringify({ t: 'room', phase: this.phase, level: this.set.mode === 'story' ? STORY[this.level] : this.set.world, host: this.host, dup: this.dup, set: this.set, seats: [...this.seats.map(s => ({ s: s.slot, name: s.name, hero: s.hero, on: s.on, team: s.team ?? 0 })), ...this.bots.map(b => ({ s: b.slot, name: b.name, hero: b.hero, on: true, team: b.team, bot: true }))] } satisfies ServerMsg));
  }

  // ---- surviving a server restart ----
  toJSON(): Saved { return { code: this.code, phase: this.phase, level: this.level, host: this.host, dup: this.dup, end: this.end, set: this.set, seats: this.seats.map(({ msgs, said, ...s }) => s) }; }
  restore(d: Saved) { this.code = d.code; this.phase = d.phase; this.level = d.level; this.host = d.host; this.dup = d.dup; this.end = d.end; if (d.set) this.set = d.set; this.seats = d.seats.map(s => ({ ...s, msgs: 0 })); this.endAt = Date.now() + 15_000; this.startedAt = Date.now(); }
}
