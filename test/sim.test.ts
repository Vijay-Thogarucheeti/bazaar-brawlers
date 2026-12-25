import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAL, HEROES, LEVELS } from '../src/shared/config';
import { RoomManager } from '../src/server/RoomManager';
import { Simulation } from '../src/server/sim/Simulation';
import type { Snap } from '../src/shared/protocol';
import { think } from './bot';

/** Plays levels at full speed with n bots. */
export function play(n: number, o: { skill?: number; from?: number; tries?: number; heroes?: string[] } = {}) {
  const log: { level: number; waves: number; boss: number; tries: number; msStep: number; bytes: number; kos: number; won: boolean }[] = [];
  for (let lv = o.from ?? 0; lv < 3; lv++) {
    let tries = 0, won = false, waves = 0, boss = 0, ms = 0, steps = 0, bytes = 0, kos = 0;
    while (!won && tries < (o.tries ?? 6)) {
      tries++;
      const sim = new Simulation(); const hs = o.heroes ?? HEROES.map(h => h.id);
      for (let i = 0; i < n; i++) sim.addPlayer(i, hs[i % hs.length]);
      sim.levels.load(lv);
      let bossAt = 0, t = 0;
      for (; t < 30 * 900; t++) {
        const a = performance.now(); const out = sim.step(); ms += performance.now() - a; steps++;
        if (sim.world.boss && !bossAt) bossAt = t;
        if (out) { won = out === 'clear'; kos += sim.world.players.reduce((a, p) => a + p.stats.kos, 0); break; }
        if (t % 5 === 0) {
          const s = JSON.parse(JSON.stringify(sim.snapshot())) as Snap; bytes = Math.max(bytes, JSON.stringify(s).length);
          for (const p of sim.world.players) { const b = think(s, p.slot, p.hero.id, o.skill ?? .8); p.mx = b.x; p.my = b.y; p.atk = !!b.a; p.rev = !!b.r; if (b.jump) p.wantJump = true; if (b.spec) p.wantSpec = .25; }
        }
      }
      waves = (bossAt || t) / 30; boss = bossAt ? (t - bossAt) / 30 : 0;
    }
    log.push({ level: lv + 1, waves: Math.round(waves), boss: Math.round(boss), tries, msStep: +(ms / steps).toFixed(3), bytes, kos, won });
  }
  return log;
}
const world = (n: number, heroes = HEROES.map(h => h.id)) => { const s = new Simulation(() => .5); for (let i = 0; i < n; i++) s.addPlayer(i, heroes[i]); s.levels.load(0); return s; };
const run = (s: Simulation, sec: number, f?: () => void) => { for (let i = 0; i < sec * 30; i++) { f?.(); s.step(); } };

if (!process.argv[1].includes("balance")) for (const n of [1, 2, 5, 10]) test(`${n} player(s) can finish all three levels`, () => {
  const log = play(n, { tries: 25 }); console.table(log);
  assert.ok(log.every(l => l.won), 'every level is winnable');
  assert.ok(log.every(l => l.boss >= 30), 'no boss falls in under 30 seconds');
});

test('ten players hammering a helpless boss still need over 30 seconds', () => {
  const s = world(10); s.world.left = 3900; s.world.right = 5200; s.boss.enter(); s.levels.mode = 'boss';
  let t = 0;
  while (s.world.boss && !s.world.boss.dead && t++ < 9000) {
    const b = s.world.boss; if (b.state === 'move') b.t = 1; // never lets it attack
    for (const p of s.world.players) { p.x = b.x - 70; p.y = b.y; p.face = 1; p.atk = true; p.wantSpec = .25; p.inv = 1; }
    s.step();
  }
  console.log('  worst case:', (t / 30).toFixed(1), 's'); assert.ok(t / 30 > 30 && t < 9000);
});
test('boss health, enemy count and enemy health grow with players', () => {
  const hp = [1, 2, 5, 10].map(n => { const s = world(n); s.boss.enter(); return s.world.boss!.max; });
  const count = [1, 2, 5, 10].map(n => { const s = world(n); run(s, 2.5); return s.levels.remaining; });
  console.log('  boss hp', hp, ' first wave', count);
  for (let i = 1; i < 4; i++) { assert.ok(hp[i] > hp[i - 1]); assert.ok(count[i] > count[i - 1]); }
});
test('boss health pool resizes when someone leaves, keeping its percentage', () => {
  const s = world(10); s.boss.enter(); s.levels.mode = 'boss'; const b = s.world.boss!; b.hp = b.max * .9; const m = b.max;
  s.setConnected(9, false); s.step(); assert.ok(b.max < m); assert.ok(Math.abs(b.hp / b.max - .9) < .001);
});
test('special has a 3 second cooldown however often it is pressed', () => {
  for (const h of HEROES) {
    const s = world(1, [h.id]); let n = 0;
    run(s, 2.9, () => { s.world.players[0].wantSpec = .25; n += s.world.events.filter(e => e[0] === 'spec').length; s.world.events = []; });
    n += s.world.events.filter(e => e[0] === 'spec').length; assert.equal(n, 1, h.id);
  }
});
test('every special and basic attack hurts enemies', () => {
  for (const h of HEROES) for (const kind of ['special', 'basic']) {
    const s = world(1, [h.id]); s.levels.mode = 'done'; const p = s.world.players[0]; p.x = 500; p.y = 80;
    const e = s.enemies.spawn('trunk', 560, 80); e.stun = 9; const hp = e.hp;
    if (kind === 'special') p.wantSpec = .25; else p.atk = true;
    run(s, 3); assert.ok(e.hp < hp, `${h.id} ${kind}`);
  }
});
test('simultaneous attacks all count, and a kill is credited once', () => {
  const s = world(10); s.levels.mode = 'done'; const e = s.enemies.spawn('crab', 600, 80); e.stun = 9;
  for (const p of s.world.players) { p.x = 540; p.y = 80; p.atk = true; }
  run(s, 1); assert.equal(s.world.players.reduce((a, p) => a + p.stats.kills, 0), 1); assert.equal(s.world.totalKills, 1);
  assert.ok(Math.abs(s.world.players.reduce((a, p) => a + p.stats.dmg, 0) - e.max) < .01);
});
test('health kit: +25, one collector, ignored at full health, gone after 10 s', () => {
  const s = world(2); s.levels.mode = 'done'; const [a, b] = s.world.players;
  a.x = b.x = 300; a.y = b.y = 80; s.world.kits.push({ id: 1, x: 300, y: 80, ttl: 10 }); run(s, 1); assert.equal(s.world.kits.length, 1, 'full health leaves it');
  a.hp = 50; b.hp = 50; s.step(); assert.equal(a.hp + b.hp, 125); assert.equal(s.world.kits.length, 0);
  a.hp = 90; b.hp = 100; s.world.kits.push({ id: 2, x: 300, y: 80, ttl: 10 }); s.step(); assert.equal(a.hp, 100);
  s.world.kits.push({ id: 3, x: 900, y: 80, ttl: 10 }); run(s, 9.8); assert.equal(s.world.kits.length, 1); run(s, .4); assert.equal(s.world.kits.length, 0);
});
test('no damage during the moment after a hit', () => {
  const s = world(1); const p = s.world.players[0]; p.inv = 0; assert.ok(s.combat.hurtPlayer(p, 10, 0)); assert.ok(!s.combat.hurtPlayer(p, 10, 0));
});
test('knockout, 3 second revive, and defeat when everyone is down', () => {
  const s = world(2, ['tuk', 'dhola']); const [a, b] = s.world.players; a.x = b.x = 300; a.y = b.y = 80; a.inv = 0; s.combat.hurtPlayer(a, 999, 0); assert.ok(a.ko);
  s.levels.mode = 'go'; b.rev = true; b.inv = 99; run(s, 2.8); assert.ok(a.ko); run(s, .4); assert.ok(!a.ko); assert.equal(b.stats.revives, 1);
  a.inv = b.inv = 0; s.combat.hurtPlayer(a, 999, 0); s.combat.hurtPlayer(b, 999, 0); assert.equal(s.levels.update(), 'defeat');
});
test('clearing a level restores everyone to 100 with specials ready', () => {
  const s = world(2); s.boss.enter(); s.levels.mode = 'boss'; const [a, b] = s.world.players; a.hp = 5; a.specCd = 2; b.ko = true; b.hp = 0; s.world.boss!.dead = true;
  assert.equal(s.levels.update(), 'clear'); assert.ok([a, b].every(p => p.hp === BAL.playerHp && !p.ko && p.specCd === 0));
});
test('room rules: 10 seats, unique heroes, host only start, host handover, seat kept on reconnect', () => {
  const sent: string[] = []; const r = new RoomManager({ send: (_s, t) => sent.push(t), broadcast: t => sent.push(t), clock() {}, save() {} }); r.code = 'TESTS';
  for (let i = 0; i < 10; i++) { const s = r.join('token-token-tok' + i, 'P' + i); assert.ok('slot' in s); r.connected((s as any).slot); }
  assert.equal((r.join('token-token-extra', 'late') as any).err, 'full');
  r.message(0, '{"t":"hero","h":"tuk"}'); r.message(1, '{"t":"hero","h":"tuk"}'); assert.equal(r.seats[1].hero, null);
  r.message(1, '{"t":"start"}'); assert.equal(r.phase, 'lobby'); r.message(1, '{"t":"hero","h":"pip"}');
  r.disconnected(0); assert.equal(r.host, 1); r.message(1, '{"t":"start"}'); assert.equal(r.phase, 'playing');
  assert.equal(r.sim!.world.up().length, 1);
  const back = r.join('token-token-tok0', 'P0') as any; assert.equal(back.slot, 0); r.connected(0); assert.equal(r.seats[0].hero, 'tuk'); assert.equal(r.sim!.world.up().length, 2);
  r.message(2, '{"t":"hero","h":"dhola"}'); assert.equal(r.sim!.world.players.length, 3, 'late joiner drops into the fight');
  for (const bad of ['', 'x', 'null', '[]', '{"t":"i","x":"9e99","y":null}', '{"t":"i","x":50,"y":-50}']) r.message(1, bad);
  assert.ok(Math.abs(r.sim!.world.bySlot(1)!.mx) <= 1); void LEVELS;
});
