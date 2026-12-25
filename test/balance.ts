import { HEROES } from '../src/shared/config';
import { play } from './sim.test';
const avg = (n: number, heroes?: string[], reps = 14) => { const r = [0, 1, 2].map(() => ({ t: 0, b: 0, w: 0 })); for (let i = 0; i < reps; i++) play(n, { tries: 25, heroes, skill: .8 }).forEach((l, k) => { r[k].t += l.tries / reps; r[k].b += l.boss / reps; r[k].w += l.waves / reps; }); return r.map(x => `${x.t.toFixed(1)}x ${x.w.toFixed(0)}+${x.b.toFixed(0)}s`); };
console.log('attempts per level, waves+boss seconds');
for (const h of HEROES) console.log(h.id.padEnd(10), avg(1, [h.id]).join(' | '));
for (const n of [2, 3, 5, 8, 10]) console.log(String(n).padEnd(10), avg(n).join(' | '));
