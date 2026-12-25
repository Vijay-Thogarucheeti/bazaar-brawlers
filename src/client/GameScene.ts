import { DT, ENEMIES, heroOf, HEROES } from '../shared/config';
import { jump, Mover, stepMove } from '../shared/movement';
import { A, BossSnap, GameEvent, PSnap, SeatInfo, Snap } from '../shared/protocol';
import { drawBackdrop, HORIZON, VIEW_H } from './art/backdrops';
import { drawBoss, drawEnemy } from './art/foes';
import { box, C, ell, INK, line, poly, shape } from './art/rig';
import { AudioManager } from './AudioManager';
import { Effects } from './Effects';
import { InputController } from './InputController';
import { SpriteCache } from './SpriteCache';

const DELAY = 0.12; // draw others this far in the past, so there are always two updates to blend between
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
interface Fading { type: string; x: number; y: number; z: number; t: number }
/** Draws the battlefield. Everyone else is blended between updates; your own hero is predicted so it reacts at once. */
export class GameScene {
  fx = new Effects(); me = -1; seats: SeatInfo[] = []; latest: Snap | null = null; running = false; menu = true;
  rtt = () => 0; onEvent: (e: GameEvent) => void = () => {};
  private c: C; private vw = 960; private sprites: SpriteCache; private snaps: Snap[] = []; private offset = Infinity; private cam = 0; private clock = 0; private last = 0; private acc = 0;
  private pred: Mover & { on: boolean } = { x: 0, y: 0, z: 0, vz: 0, runT: 0, on: false }; private history: { t: number; x: number; y: number }[] = [];
  private anims = new Map<string, { a: number; t: number }>(); private flash = new Map<number, number>(); private fading: Fading[] = []; private lastBoss: BossSnap | null = null; private bossOut = -1;

  constructor(private cv: HTMLCanvasElement, private input: InputController, private audio: AudioManager) {
    this.c = cv.getContext('2d', { alpha: false })!; const dpr = Math.min(2, devicePixelRatio || 1); this.sprites = new SpriteCache(Math.max(1, Math.min(1.6, dpr * Math.min(1.1, innerHeight / VIEW_H))));
    new ResizeObserver(() => this.resize()).observe(cv); this.resize(); requestAnimationFrame(t => this.frame(t));
  }
  private resize() { const r = this.cv.getBoundingClientRect(); if (!r.width || !r.height) return; const d = Math.min(1.75, devicePixelRatio || 1); this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d); this.vw = VIEW_H * r.width / r.height; }
  begin() { this.snaps = []; this.latest = null; this.offset = Infinity; this.pred.on = false; this.fading = []; this.anims.clear(); this.lastBoss = null; this.bossOut = -1; this.fx.bits = []; this.fx.words = []; this.fx.rings = []; this.running = true; this.menu = false; }
  private mine() { return this.latest?.p.find(p => p[0] === this.me); }
  tryJump() { const p = this.mine(); if (this.running && p && p[5] !== A.ko) jump(this.pred); }

  push(s: Snap) {
    const now = performance.now() / 1000, off = now - s.k * DT;
    if (this.latest && s.k <= this.latest.k) { this.snaps = []; this.offset = Infinity; }
    if (this.latest && this.latest.lv !== s.lv) { this.pred.on = false; this.cam = 0; }
    this.offset = off < this.offset ? off : Math.min(off, this.offset + (off - this.offset) * .02); // follow the fastest arrivals, drift slowly
    this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift(); this.latest = s; if (s.boss) this.lastBoss = s.boss; this.reconcile(now); s.ev.forEach(e => this.event(e, s));
  }
  /** Compare the server's position with where we were one round trip ago, and ease out the difference. */
  private reconcile(now: number) {
    const p = this.mine(), me = this.pred; if (!p) { me.on = false; return; }
    if (!me.on) { Object.assign(me, { x: p[1], y: p[2], z: 0, vz: 0, on: true }); this.history = []; return; }
    const at = now - this.rtt() / 1000 - DT; let h = this.history[0]; if (!h) return; for (const q of this.history) if (q.t <= at) h = q; else break;
    const ex = p[1] - h.x, ey = p[2] - h.y, d = Math.hypot(ex, ey), k = d > 130 ? 1 : p[8] & 6 ? .45 : d < 3 ? .05 : .16;
    me.x += ex * k; me.y += ey * k; for (const q of this.history) { q.x += ex * k; q.y += ey * k; }
  }
  private predict(dt: number, now: number) {
    const s = this.latest, p = this.mine(); if (!s || !p || !this.pred.on) return;
    const free = p[5] !== A.ko && !(p[8] & 6), speed = heroOf(this.heroId(this.me)).speed, slow = this.input.revive ? .25 : 1; this.acc = Math.min(.2, this.acc + dt);
    while (this.acc >= DT) { this.acc -= DT; stepMove(this.pred, free ? this.input.x * slow : 0, free ? this.input.y * slow : 0, speed, s.b[0], s.b[1], DT); this.history.push({ t: now - this.acc, x: this.pred.x, y: this.pred.y }); } while (this.history.length > 60) this.history.shift();
  }
  private heroId(slot: number) { return this.seats.find(q => q.s === slot)?.hero ?? HEROES[0].id; }

  // ---- things that happened on the server, turned into sparks and sound ----
  private event(e: GameEvent, s: Snap) {
    const fx = this.fx, au = this.audio, n = e as number[], own = n[1] === this.me, pl = s.p.find(p => p[0] === n[1]), at = (id: number) => { const q = s.e.find(q => q[0] === id); if (q) return { x: q[2], y: q[3], h: ENEMIES[q[1]].h + q[4] }; const b = this.lastBoss; return b?.id === id ? { x: b.x, y: b.y, h: 170 } : null; };
    switch (e[0]) {
      case 'dmg': { this.flash.set(n[1], this.clock); const w = at(n[1]), me = n[4] === this.me; if (w && (me || s.p.length < 5 || Math.random() < .35)) fx.word(w.x, w.y - w.h * .8, String(n[2]), n[3] === 2 ? '#7de2d1' : n[3] ? '#ff5d8f' : me ? '#ffd166' : '#fff4dc', n[3] === 1 ? 28 : me ? 21 : 15); break; }
      case 'spark': { const cols: Record<string, string[]> = { spit: ['#c9c0ff', '#6d5bd0'], soot: ['#33303d', '#ff8a3d'], shard: ['#fff', '#a8f0e4'], seed: ['#ff9f1c', '#4b9b4a'] }; fx.burst(n[1], n[2] - 45, s.p.length > 4 ? 3 : 6, cols[e[3]] ?? ['#fff', '#ffd166'], 190, 5); if (e[3] === 'hit') fx.bump(1.5); au.sound('hit', .7); break; }
      case 'atk': au.sound('a_' + this.heroId(n[1]), own ? 1 : .35); break;
      case 'spec': this.special(String(e[2]), n[3], n[4], n[5]); au.sound('s_' + e[2], own ? 1 : .55); break;
      case 'hurt': if (pl) { fx.word(pl[1], pl[2] - 105, '-' + n[2], '#ff6b5e', own ? 26 : 17); fx.burst(pl[1], pl[2] - 50, 5, ['#ff6b5e', '#fff'], 160, 4); } if (own) { fx.bump(6); fx.flash = .35; au.sound('hurt'); } break;
      case 'heal': case 'take': if (pl) { fx.word(pl[1], pl[2] - 112, '+' + (e[0] === 'heal' ? n[2] : n[4]), '#8ff0a4', 24); fx.ring(pl[1], pl[2], 60, '#8ff0a4', .5); fx.burst(pl[1], pl[2] - 40, 14, ['#8ff0a4', '#fff4dc', '#ff5d8f'], 170, 5, false, -120); } if (e[0] === 'take') au.sound('take'); break;
      case 'ko': if (pl) { fx.word(pl[1], pl[2] - 90, 'DOWN!', '#ff6b5e', 28); fx.ring(pl[1], pl[2], 80, '#ff6b5e'); } au.sound('ko'); break;
      case 'revive': if (pl) { fx.word(pl[1], pl[2] - 110, 'BACK UP!', '#8ff0a4', 26); fx.ring(pl[1], pl[2], 110, '#8ff0a4', .6); } au.sound('revive'); break;
      case 'die': this.fading.push({ type: String(e[2]), x: n[3], y: n[4], z: n[5], t: 0 }); fx.burst(n[3], n[4] - 40, 16, ['#ffd166', '#ff8a5c', '#fff4dc', '#7de2d1'], 280, 7, true); fx.ring(n[3], n[4], 55, '#fff4dc', .3); au.sound('die'); break;
      case 'boom': { const x = n[2], y = n[3], r = n[4]; if (e[1] === 'circle') { fx.ring(x, y, r, '#ffb36b', .4, 12, true); fx.burst(x, y - 8, 14, ['#ffd166', '#e4572e', '#fff4dc'], 260, 7); fx.bump(r > 100 ? 9 : 4); au.sound('boom', r > 100 ? 1 : .55); } else if (e[1] === 'beam') { fx.bump(7); au.sound('beam'); } else if (e[1] === 'ring') { fx.bump(9); au.sound('boom'); } break; }
      case 'jump': if (own) au.sound('jump', .6); break;
      case 'tell': au.sound('tell', .5); break; case 'eshot': au.sound('eshot', .7); break; case 'block': au.sound('block', .4); break;
      case 'kit': au.sound('kit'); fx.ring(n[1], n[2], 45, '#8ff0a4'); break;
      case 'pop': fx.burst(n[1], n[2] - 40, 36, ['#ff5d8f', '#ffd166', '#12a5a0', '#fff'], 380, 8, true); fx.ring(n[1], n[2], 145, '#fff3b0', .4, 14, true); fx.bump(6); au.sound('boom', .7); break;
      case 'slam': fx.ring(n[1], n[2], 260, '#fff4dc', .7, 16); fx.burst(n[1], n[2], 40, ['#c9b79c', '#fff4dc'], 420, 9); fx.bump(15); au.sound('boom'); break;
      case 'roar': fx.bump(14); au.sound('roar'); fx.flash = .2; break; case 'boss': au.sound('roar', .7); break; case 'dash': fx.bump(8); au.sound('beam', .7); break;
      case 'blink': fx.burst(n[1], n[2] - 90, 26, ['#ff8fab', '#ffd166', '#7de2d1'], 260, 6, true); au.sound('s_pip', .6); break;
      case 'shieldbreak': { const w = at(n[1]); if (w) { fx.word(w.x, w.y - 210, 'COCOON BROKEN!', '#7de2d1', 26); fx.burst(w.x, w.y - 100, 40, ['#fff', '#7de2d1'], 400, 8, true); } fx.bump(10); au.sound('s_kanch'); break; }
      case 'bossdead': this.bossOut = 0; for (let i = 0; i < 6; i++) setTimeout(() => { fx.burst(n[3] + (Math.random() - .5) * 130, n[4] - 40 - Math.random() * 130, 30, ['#ffd166', '#ff8a5c', '#fff4dc', '#ff5d8f'], 420, 9, i % 2 > 0); fx.bump(12); au.sound('boom'); }, i * 160); fx.flash = .6; break;
    }
    this.onEvent(e);
  }
  private special(id: string, x: number, y: number, f: number) {
    const fx = this.fx, h = heroOf(id);
    switch (id) {
      case 'saffron': fx.ring(x, y, 145, '#ff8a3d', .5, 18, true); fx.burst(x, y - 10, 46, ['#ff8a3d', '#ffd166', '#e4572e'], 380, 10, false, -300); break;
      case 'dhola': [0, 1, 2].forEach(i => setTimeout(() => fx.ring(x, y, 170 + i * 22, ['#ffb627', '#ff5d8f', '#fff4dc'][i], .5, 14), i * 90)); fx.bump(11); break;
      case 'patang': fx.beams.push({ x, y, f, t: 0, col: '#ff5d8f', len: 640 }); break;
      case 'marigold': fx.ring(x, y, 155, '#ff9f1c', .55, 12, true); fx.burst(x, y - 20, 44, ['#ff9f1c', '#ffd166', '#ff5d8f', '#4b9b4a'], 330, 9, true, 120); break;
      case 'brine': fx.ring(x + f * 40, y, 250, '#7de2d1', .4, 6); setTimeout(() => { fx.ring(x, y, 130, '#7de2d1', .4, 16, true); fx.burst(x, y, 34, ['#7de2d1', '#fff', '#2b6777'], 380, 8); fx.bump(9); }, 420); break;
      default: fx.burst(x + f * 20, y - 45, 22, [h.color, h.accent, '#fff'], 260, 7);
    }
  }

  // ---- drawing ----
  private frame(ms: number) {
    requestAnimationFrame(t => this.frame(t)); const now = ms / 1000, dt = Math.min(.05, Math.max(0, now - this.last)); this.last = now; this.clock += dt;
    const c = this.c, k = this.cv.height / VIEW_H; c.setTransform(k, 0, 0, k, 0, 0); if (this.menu) return this.drawMenu(c);
    if (!this.latest) { c.fillStyle = '#0c2a3a'; c.fillRect(0, 0, this.vw, VIEW_H); return; }
    const t = performance.now() / 1000; if (this.running) this.predict(dt, t); this.fx.update(dt); if (this.bossOut >= 0) this.bossOut += dt; for (const g of this.fading) g.t += dt; this.fading = this.fading.filter(g => g.t < .4); this.draw(c, (t - this.offset - DELAY) / DT);
  }
  /** Title screen: the ten heroes lined up on Lantern Street. */
  private drawMenu(c: C) {
    drawBackdrop(c, 0, this.clock * 14, this.vw); const n = HEROES.length, narrow = this.vw < 700, per = narrow ? 5 : n, gap = Math.min(112, (this.vw - 60) / per);
    HEROES.forEach((h, i) => { const row = Math.floor(i / per), x = this.vw / 2 + ((i % per) - (per - 1) / 2) * gap, y = HORIZON + (narrow ? 12 : 26) + (i % 2) * 28 + row * 70; this.shadow(c, x, y, 28); this.sprites.draw(c, 'h', h.id, Math.floor(this.clock / 2.4) % n === i ? A.cheer : A.idle, this.clock + i * .23, x, y, i % per >= per / 2 ? -1 : 1); });
  }
  private shadow(c: C, x: number, y: number, r: number, z = 0) { c.fillStyle = 'rgba(12,10,24,.38)'; c.beginPath(); c.ellipse(x, HORIZON + y - (this.menu ? HORIZON : 0), r * (1 - Math.min(.5, z / 300)), r * .3, 0, 0, 7); c.fill(); }
  private since(key: string, a: number) { let m = this.anims.get(key); if (!m || m.a !== a) this.anims.set(key, (m = { a, t: this.clock })); return this.clock - m.t; }

  private draw(c: C, T: number) {
    const s = this.latest!; let a = this.snaps[0], b = a; for (const q of this.snaps) { b = q; if (q.k >= T) break; a = q; } const k = b.k > a.k ? Math.max(0, Math.min(1, (T - a.k) / (b.k - a.k))) : 0;
    const vw = this.vw, meP = this.mine(), focus = this.pred.on ? this.pred.x : s.p.length ? s.p.reduce((m, p) => m + p[1], 0) / s.p.length : (s.b[0] + s.b[1]) / 2, look = meP && meP[5] !== A.ko ? meP[4] : 0;
    const goal = Math.max(s.b[0], Math.min(s.b[1] - vw, focus - vw / 2 + look * vw * .07)); this.cam = Math.abs(goal - this.cam) > 1500 ? goal : lerp(this.cam, goal, .09); const cam = this.cam, sh = this.fx.shake;
    c.save(); if (sh > .2) c.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh); drawBackdrop(c, s.lv, cam, vw); this.fx.drawFloor(c, cam); for (const h of b.h) this.hazard(c, h, cam); for (const q of s.kits) this.kit(c, q, cam);
    // Everything standing on the street, back to front.
    const list: { y: number; f: () => void }[] = [], add = (y: number, f: () => void) => list.push({ y, f });
    const was = new Map(a.e.map(e => [e[0], e])), seen = (x: number) => x > cam - 160 && x < cam + vw + 160;
    for (const e of b.e) { const o = was.get(e[0]) ?? e, x = lerp(o[2], e[2], k), y = lerp(o[3], e[3], k), z = lerp(o[4], e[4], k); if (seen(x)) add(y, () => this.enemy(c, e, x, y, z, cam)); }
    for (const p of b.p) { const o = a.p.find(q => q[0] === p[0]) ?? p, self = p[0] === this.me && this.pred.on, m = this.pred, x = self ? m.x : lerp(o[1], p[1], k), y = self ? m.y : lerp(o[2], p[2], k), z = self ? m.z : lerp(o[3], p[3], k); if (seen(x)) add(y + .1, () => this.hero(c, self ? meP! : p, self, x, y, z, cam)); }
    for (const h of b.h) if (h[1] === 'decoy') add(h[3], () => this.decoy(c, h[2] - cam, h[3], h[6]));
    const bs = b.boss; if (bs) { const o = a.boss ?? bs, cut = Math.abs(bs.x - o.x) > 120, x = cut ? bs.x : lerp(o.x, bs.x, k), y = lerp(o.y, bs.y, k), z = lerp(o.z, bs.z, k); if (bs.a !== 99) add(y + .2, () => this.boss(c, bs, x - cam, y, z)); }
    else if (this.lastBoss && this.bossOut >= 0 && this.bossOut < 1.3) { const g = this.lastBoss, t = this.bossOut; add(g.y, () => { c.save(); c.globalAlpha = 1 - t / 1.3; c.translate(g.x - cam + Math.sin(t * 60) * 5, HORIZON + g.y + t * 24); c.scale(g.f, 1 - t * .35); drawBoss(c, g.k, A.stun, this.clock, true); c.restore(); }); }
    for (const g of this.fading) add(g.y, () => { const q = g.t / .4; c.save(); c.globalAlpha = 1 - q; c.translate(g.x - cam, HORIZON + g.y - g.z - Math.sin(q * 3.14) * 36); c.rotate(g.t * 3.5); c.scale(1 - g.t, 1 - g.t); drawEnemy(c, g.type, A.stun, .2); c.restore(); });
    const wasQ = new Map(a.q.map(q => [q[0], q])); for (const q of b.q) { const o = wasQ.get(q[0]) ?? q, x = lerp(o[2], q[2], k), y = lerp(o[3], q[3], k); add(y, () => { this.shadow(c, x - cam, y, 9); this.shot(c, q[1], x - cam, HORIZON + y - q[4], q[5]); }); }
    list.sort((m, n) => m.y - n.y).forEach(i => i.f()); this.fx.draw(c, cam); c.restore();
    if (s.go && Math.floor(this.clock * 2.5) % 3) { const x = vw - 92, y = 250; shape(c, '#ffb627', poly(x - 46, y - 20, x + 12, y - 20, x + 12, y - 42, x + 60, y, x + 12, y + 42, x + 12, y + 20, x - 46, y + 20), 5); c.font = '26px Bungee'; c.textAlign = 'center'; c.fillStyle = INK; c.fillText('GO', x - 8, y + 10); }
    if (this.fx.flash > 0) { c.fillStyle = `rgba(255,90,70,${this.fx.flash * .5})`; c.fillRect(0, 0, vw, VIEW_H); }
  }
  private outlined(c: C, t: string, x: number, y: number, col: string, font: string) { c.textAlign = 'center'; c.font = font; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  private bar(c: C, x: number, y: number, w: number, f: number, col: string, h = 6) { c.fillStyle = INK; c.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4); c.fillStyle = '#4b3a57'; c.fillRect(x - w / 2, y, w, h); c.fillStyle = col; c.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), h); }

  private enemy(c: C, e: Snap['e'][0], x: number, y: number, z: number, cam: number) {
    const d = ENEMIES[e[1]], X = x - cam, Y = HORIZON + y - z, hot = this.clock - (this.flash.get(e[0]) ?? -9) < .08; this.shadow(c, X, y, d.radius, z); const t = this.since('e' + e[0], e[6]) + (e[0] % 7) * .1; this.sprites.draw(c, 'e', e[1], e[6], t, X, Y, e[5]);
    if (hot) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .6; this.sprites.draw(c, 'e', e[1], e[6], t, X, Y, e[5]); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    if (e[8] & 2 && this.fx.bits.length < 300 && Math.random() < .3) this.fx.burst(x, y - 30, 1, ['#ff8a3d', '#ffd166'], 60, 5, false, -260); if (e[8] & 1) line(c, 'rgba(143,240,196,.75)', 3, ell(X, HORIZON + y, d.radius * 1.1, d.radius * .36));
    if (e[6] === A.wind) this.outlined(c, '!', X, Y - d.h - 14, '#ff6b5e', '26px Bungee'); this.bar(c, X, Y - d.h - 8, Math.max(34, d.radius * 1.5), e[7] / 100, '#ff6b5e');
  }
  private hero(c: C, p: PSnap, self: boolean, x: number, y: number, z: number, cam: number) {
    const id = this.heroId(p[0]), h = heroOf(id), X = x - cam, Y = HORIZON + y - z, ix = this.input.x, dash = (p[8] & 4) > 0; let an = p[5]; const face = self && Math.abs(ix) > .15 && an < A.attack ? Math.sign(ix) : p[4];
    if (self && an <= A.jump) an = z > 0 ? A.jump : Math.hypot(ix, this.input.y) > .15 ? (this.pred.runT > .7 ? A.run : A.walk) : A.idle; if (dash) an = A.run;
    this.shadow(c, X, y, 27, z); if (self) line(c, h.accent, 3, ell(X, HORIZON + y, 32, 10)); const t = this.since('p' + p[0], an);
    if (dash) { c.globalAlpha = .35; for (let i = 1; i < 4; i++) this.sprites.draw(c, 'h', id, an, t, X - face * i * 26, Y, face); this.fx.burst(x - face * 20, y, 1, ['#ffe14d', '#c9b79c'], 90, 6); }
    c.globalAlpha = p[8] & 1 && !dash && an !== A.ko && Math.floor(this.clock * 14) % 2 ? .55 : 1; this.sprites.draw(c, 'h', id, an, t, X, Y, face); c.globalAlpha = 1;
    const ko = an === A.ko, top = Y - (ko ? 58 : { pip: 90, dhola: 124, brine: 124, nectar: 114 }[id] ?? 108); this.outlined(c, `P${p[0] + 1} ${self ? 'You' : this.seats.find(q => q.s === p[0])?.name ?? ''}`, X, top - 4, self ? '#ffd166' : '#fff', '700 14px "Baloo 2", sans-serif');
    if (self) shape(c, '#ffd166', poly(X - 9, top - 32, X + 9, top - 32, X, top - 20), 3);
    if (!ko) this.bar(c, X, top + 1, 46, p[6] / 100, p[6] > 50 ? '#7ddc6f' : p[6] > 25 ? '#ffc145' : '#ff6b5e'); else if (p[9] > 0) this.bar(c, X, top + 2, 60, p[9] / 100, '#8ff0a4', 8); else this.outlined(c, self ? 'DOWN' : 'REVIVE', X, top + 14, '#ff8a7e', '15px Bungee');
  }
  private boss(c: C, b: BossSnap, x: number, y: number, z: number) {
    this.shadow(c, x, y, 88, z); c.save(); c.translate(x, HORIZON + y - z); c.save(); c.scale(b.f, 1); if (this.clock - (this.flash.get(b.id) ?? -9) < .05) c.translate(-4, 0); drawBoss(c, b.k, b.a, this.clock, b.hp < b.max * .34); c.restore();
    if (b.inv) { c.globalAlpha = .5 + Math.sin(this.clock * 12) * .2; line(c, '#fff4dc', 5, ell(0, -110, 112, 128)); c.globalAlpha = 1; }
    if (b.sh > 0) { c.globalAlpha = .28; shape(c, '#fff4dc', ell(0, -112, 108, 132), 0); c.globalAlpha = .9; line(c, '#fff', 2.5, c => { for (let i = 0; i < 9; i++) { const yy = -230 + i * 28, w = Math.sqrt(Math.max(0, 1 - ((yy + 112) / 132) ** 2)) * 108; c.moveTo(-w, yy); c.quadraticCurveTo(0, yy + 26 * (i % 2 ? 1 : -1), w, yy); } }); this.bar(c, 0, -266, 130, b.sh / 100, '#7de2d1', 8); c.globalAlpha = 1; } c.restore();
  }
  private decoy(c: C, x: number, y: number, left: number) { this.shadow(c, x, y, 20); c.save(); c.translate(x, HORIZON + y); c.rotate(Math.sin(this.clock * 14) * (left < 60 ? .2 : .07)); shape(c, '#12a5a0', poly(-20, 0, 20, 0, 11, -36, -11, -36)); shape(c, '#ffb627', poly(-16, -62, 0, -92, 16, -62)); shape(c, '#f1c27d', ell(0, -50, 21, 19)); shape(c, INK, ell(-7, -52, 3, 5), 0); shape(c, INK, ell(8, -52, 3, 5), 0); shape(c, '#e4572e', ell(0, -42, 5, 4), 0); c.restore(); }
  private shot(c: C, kind: string, x: number, y: number, a: number) {
    c.save(); c.translate(x, y); c.rotate(a); const w = Math.sin(this.clock * 40);
    switch (kind) {
      case 'kite': line(c, '#fff4dc', 2, c => { c.moveTo(-16, 0); c.quadraticCurveTo(-26, 8, -36, w * 6); }); shape(c, '#ff5d8f', poly(18, 0, 0, -13, -16, 0, 0, 13), 2.5); shape(c, '#ffd166', poly(18, 0, 0, -13, 0, 13), 0); break;
      case 'bee': shape(c, '#fff', ell(-2, -8, 5, 5 + w * 2), 1.5); shape(c, '#f2a900', ell(0, 0, 10, 7), 2.5); line(c, INK, 3, c => { c.moveTo(-3, -5); c.lineTo(-3, 5); c.moveTo(3, -6); c.lineTo(3, 6); }); break;
      case 'shard': shape(c, '#a8f0e4', poly(18, 0, -4, -8, -12, 2, -2, 7), 2); shape(c, '#fff', poly(14, 0, -2, -4, -2, 1), 0); break;
      case 'seed': c.rotate(this.clock * 12); for (let i = 0; i < 6; i++) shape(c, i % 2 ? '#ffd166' : '#ff9f1c', ell(Math.cos(i * 1.05) * 7, Math.sin(i * 1.05) * 7, 6, 6), 1.5); shape(c, '#7b2d1b', ell(0, 0, 4, 4), 0); break;
      case 'spit': shape(c, '#c9c0ff', ell(0, 0, 11, 9), 2.5); shape(c, '#fff', ell(3, -3, 3, 2), 0); break;
      case 'ticket': c.rotate(this.clock * 10); shape(c, '#f3dca4', box(-12, -7, 24, 14, 2), 2.5); line(c, '#8c2f39', 2, c => { c.moveTo(-7, 0); c.lineTo(7, 0); }); break;
      default: line(c, '#ff5d8f', 2, c => { c.moveTo(-14, 0); c.quadraticCurveTo(-28, 6, -38, -4); }); shape(c, '#fff', poly(22, 0, -14, -4, -14, 4), 2);
    }
    c.restore();
  }
  /** A warm tiffin tin with a green cross: +25 HP. */
  private kit(c: C, [, x, y, t]: Snap['kits'][0], cam: number) {
    if (t < 30 && Math.floor(this.clock * 8) % 2) return; const X = x - cam, Y = HORIZON + y - 20 + Math.sin(this.clock * 4) * 4, g = c.createRadialGradient(X, Y, 4, X, Y, 48); g.addColorStop(0, 'rgba(143,240,164,.8)'); g.addColorStop(1, 'rgba(143,240,164,0)'); c.fillStyle = g; c.fillRect(X - 50, Y - 50, 100, 100); this.shadow(c, X, y, 17);
    line(c, INK, 3.5, c => { c.moveTo(X - 11, Y - 12); c.quadraticCurveTo(X, Y - 30, X + 11, Y - 12); }); shape(c, '#e9ecef', box(X - 16, Y - 13, 32, 13, 4)); shape(c, '#e9ecef', box(X - 16, Y, 32, 14, 4)); shape(c, '#3fae5a', box(X - 4, Y - 11, 8, 23, 1), 0); shape(c, '#3fae5a', box(X - 11, Y - 4, 22, 8, 1), 0);
  }
  /** Red shows where a hit will land; it turns bright when it does. */
  private hazard(c: C, [, kind, x, y, a, b, t, age]: Snap['h'][0], cam: number) {
    const X = x - cam, Y = HORIZON + y, on = t === 0, warn = `rgba(255,70,60,${.27 + Math.sin(this.clock * 18) * .08})`, flat = (r: number) => ell(X, Y, r, r / 1.5);
    if (kind === 'circle' && !on) { shape(c, warn, flat(a), 0); line(c, '#ff4d3d', 3, flat(a)); line(c, '#ffd166', 3, flat(a * Math.max(0, 1 - t / 95))); }
    else if (kind === 'beam' || kind === 'lane') {
      const x0 = a > 0 ? X : X - 1400; if (!on || kind === 'lane') { c.fillStyle = warn; c.fillRect(x0, Y - b, 1400, b * 2); c.fillStyle = '#ff4d3d'; c.fillRect(x0, Y - b, 1400, 2); c.fillRect(x0, Y + b - 2, 1400, 2); }
      else { const w = b * (1 - Math.abs(age - 40) / 130); c.fillStyle = 'rgba(255,193,69,.55)'; c.fillRect(x0, Y - b, 1400, b * 2); c.fillStyle = '#ffd166'; c.fillRect(x0, Y - 46 - w, 1400, w * 2); c.fillStyle = '#fff'; c.fillRect(x0, Y - 46 - w * .45, 1400, w * .9); }
    } else if (kind === 'ring') { if (!on) shape(c, warn, flat(70), 0); else { const r = a * age / 100; c.globalAlpha = 1 - age / 130; line(c, '#ff4d3d', 20, flat(r)); line(c, '#fff4dc', 7, ell(X, Y - 6, r, r / 1.5)); c.globalAlpha = 1; } }
    else if (kind === 'slow') {
      c.globalAlpha = .4; shape(c, '#8ff0c4', flat(a), 0); c.globalAlpha = 1; line(c, '#fff4dc', 4, flat(a)); const q = this.clock * 2, pt = (g: number, r: number): [number, number] => [X + Math.cos(g) * a * r, Y + Math.sin(g) * a * r / 1.5];
      line(c, '#fff4dc', 5, c => { for (let i = 0; i < 12; i++) { c.moveTo(...pt(i * Math.PI / 6, .85)); c.lineTo(...pt(i * Math.PI / 6, .95)); } c.moveTo(X, Y); c.lineTo(...pt(q, .75)); c.moveTo(X, Y); c.lineTo(...pt(q / 8, .45)); });
    }
  }
}
