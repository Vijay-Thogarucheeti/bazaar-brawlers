/** Real WebSocket players against a running server.  npm run online3d -- http://localhost:8787 10 [full]
 *  Checks joining, a full room, unique heroes, one shared boss bar, and reconnecting. "full" plays to the end. */
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { HEROES } from '../src3d/shared/data';
import type { ServerMsg, Snap } from '../src3d/shared/net';
import { think } from './bot';
const base = process.argv[2] ?? 'http://localhost:8787', N = Number(process.argv[3] ?? 10), full = process.argv[4] === 'full';
const { code } = await (await fetch(base + '/3d/api/rooms', { method: 'POST' })).json() as { code: string }; console.log('room', code);
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
class Bot {
  ws!: WebSocket; slot = -1; hero = ''; room: Extract<ServerMsg, { t: 'room' }> | null = null; err = ''; ends: string[] = []; boss = new Map<number, string>(); snaps = 0; bytes = 0; gaps: number[] = []; lastAt = 0; last = ''; token = crypto.randomUUID(); latest: Snap | null = null;
  constructor(public i: number) {}
  open() {
    return new Promise<void>(res => {
      this.ws = new WebSocket(`${base.replace('http', 'ws')}/3d/api/rooms/${code}/ws?token=${this.token}&name=Bot${this.i + 1}`);
      this.ws.on('message', d => {
        const t = d.toString(), m = JSON.parse(t) as ServerMsg; this.bytes += t.length;
        if (m.t === 'welcome') { this.slot = m.you; res(); } else if (m.t === 'err') { this.err = m.code; res(); } else if (m.t === 'room') this.room = m; else if (m.t === 'end') { this.ends.push(m.kind); this.lastAt = 0; if (m.kind === 'victory') console.log('victory', m.kills, 'enemies', m.dmg, 'damage', m.secs, 's'); }
        else if (m.t === 's') { const now = performance.now(); if (this.lastAt) this.gaps.push(now - this.lastAt); this.lastAt = now; this.snaps++; this.latest = m; if (m.boss) this.boss.set(m.lv * 1e6 + m.k, `${m.boss.hp}/${m.boss.max}`); if (this.snaps % 2 === 0) this.act(m); }
      });
    });
  }
  send(m: unknown) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
act(s: Snap) { const b = think(s, this.slot, .85), m = JSON.stringify({ t: 'i', x: +b.x.toFixed(1), z: +b.z.toFixed(1), v: +b.v.toFixed(1), b: b.b, y: +b.y.toFixed(2), p: +b.p.toFixed(2) }); if (m !== this.last) { this.last = m; this.ws.send(m); } for (const k of b.press) this.send({ t: 'b', k, y: +b.y.toFixed(2), p: +b.p.toFixed(2) }); }
}
const bots = Array.from({ length: N }, (_, i) => new Bot(i)); await Promise.all(bots.map(b => b.open()));
assert.equal(new Set(bots.map(b => b.slot)).size, N, 'everyone has their own seat'); console.log('ok', N, 'joined at the same moment');
if (N === 10) { const x = new Bot(10); await x.open(); assert.equal(x.err, 'full'); console.log('ok 11th player is told the room is full'); }
bots.forEach(b => b.send({ t: 'hero', h: 'hanuman' })); await wait(300); assert.equal(bots[0].room!.seats.filter(s => s.hero === 'hanuman').length, 1); console.log('ok one hero, one player');
bots.forEach(b => { b.hero = HEROES[b.slot].id; }); for (let r = 0; r < 3; r++) { bots.forEach(b => b.send({ t: 'hero', h: b.hero })); await wait(150); } assert.ok(bots[0].room!.seats.every(s => s.hero)); 
const host = bots.find(b => b.slot === bots[0].room!.host)!; bots.find(b => b !== host)?.send({ t: 'start' }); await wait(200); assert.equal(host.room!.phase, 'lobby'); host.send({ t: 'start' }); await wait(1500); assert.ok(bots.every(b => b.room!.phase === 'playing' && b.latest!.p.length === N)); console.log('ok host started, everyone sees', N, 'heroes');
if (N > 1) { const b = host; b.ws.terminate(); await wait(1200); const o = bots.find(x => x !== b)!; assert.notEqual(o.room!.host, b.slot); assert.equal(o.latest!.p.length, N - 1); b.lastAt = 0; const seat = b.slot; await b.open(); await wait(400); assert.equal(b.slot, seat); assert.equal(o.latest!.p.length, N); console.log('ok host dropped, host moved on, player got seat and hero back'); }
const t0 = Date.now(), until = () => full ? bots[0].ends.includes('victory') : bots[0].ends.length > 0; while (!until() && Date.now() - t0 < (full ? 40 : 6) * 60_000) { await wait(500); const b = bots[0]; if ((b.room!.phase === 'clear' || b.room!.phase === 'defeat')) bots.find(x => x.slot === b.room!.host)!.send({ t: 'next' }); }
assert.ok(until(), 'fight finished'); let same = 0; for (const [k, v] of bots[0].boss) { for (const b of bots) if (b.boss.has(k)) assert.equal(b.boss.get(k), v); same++; }
console.log(`ok boss health identical for all ${N} players in ${same} updates`); const g = bots.flatMap(b => b.gaps).sort((a, b) => a - b), q = (p: number) => g[Math.floor(g.length * p)].toFixed(0); console.log(`ends: ${bots[0].ends}  update gap ms: median ${q(.5)}, 99% ${q(.99)}  per player ${(bots[0].bytes / ((Date.now() - t0) / 1000) / 1024).toFixed(1)} KB/s`);
bots.forEach(b => b.ws.close()); process.exit(0);
