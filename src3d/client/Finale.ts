import * as THREE from 'three';
import { FIN } from '../shared/data';
import { Boxes, sight } from '../shared/world';
import type { Fx } from './Fx';
import { cut, dust, flare } from './Might';
import { clamp, col, ease, later, rnd, v3 } from './Powers';
import { forget } from './Vfx';
/** The last blow on a boss, told in slow motion: the giant rises, the ultimate flies, the wounds open, the boss falls. */
export interface Finale { hero: THREE.Vector3; over: boolean; gone: boolean; dark: number; fall: number; pace: (raw: number) => number; body: (root: THREE.Object3D) => void; camera: (c: THREE.PerspectiveCamera, b: Boxes) => void; dissolve: () => void }
const LIE: Record<string, number> = { mahisha: 1.7, vritra: 1.1, indrajit: 1.5 };
export function finale(fx: Fx, id: string, _slot: number, hero: THREE.Vector3, boss: THREE.Vector3, land: number, size: () => number, snd: (k: string, v?: number) => void): Finale {
  const d = boss.clone().sub(hero).setY(0).normalize(), u = v3(-d.z, 0, d.x), down = land + 3.3, hit = down + 1.35; let t = 0, sunk = 0, last = -1, wounds: THREE.Vector3[] = [], gone = false; const lie = LIE[id] ?? 1.6;
  const once = (s: number) => last < s && t >= s, lying = () => v3(boss.x + d.x * 3.4, .1, boss.z + d.z * 3.4);
  /** a wound opens on the side that faces the hero */
  const wound = (j: number) => { const a = [.2, -.7, .8, -.2, .5][j % 5], h = [1.2, .2, -.6, 2.2, -1.4][j % 5], p = boss.clone().addScaledVector(d, -1.5).addScaledVector(u, a * 1.5); p.y += h; wounds.push(p); cut(fx, p.x, p.y, p.z, Math.atan2(-d.x, -d.z), 4.6, '#ff2a14', '#fff0d0', .17, j % 2 ? .9 : -.8, .1, !!(j % 2)); flare(fx, p.x, p.y, p.z, 3, '#ff4a1a', '#fff0d0', .07, 14); fx.bleed(p.x, p.y, p.z, -d.x * .8 + u.x * a, .55, -d.z * .8 + u.z * a, 95, 15); fx.bump(.35); snd('heavy', .9); for (let i = 0; i < 4; i++) later(180 + i * 110, () => fx.pool(p.x - d.x * rnd(1, 6) + u.x * rnd(-3, 3), p.z - d.z * rnd(1, 6) + u.z * rnd(-3, 3), rnd(.7, 1.8))); };
  const F: Finale = {
    hero, over: false, gone: false, dark: 1, fall: 0,
    pace: raw => {
      last = t; t += raw; F.over = t > land + FIN.fall + 4.6;
      if (once(.02)) { flare(fx, boss.x, boss.y, boss.z, 13, '#ff5a2a', '#ffffff', .5, 16); fx.sparks(boss.x, boss.y, boss.z, 60, col('#ffe0a0'), 14, .5); fx.bleed(boss.x - d.x * 2, boss.y, boss.z - d.z * 2, -d.x, .5, -d.z, 40, 10); }
      if (once(land)) { snd('mega'); flare(fx, boss.x, boss.y, boss.z, 20, '#ffb04a', '#ffffff', .5, 20); fx.sparks(boss.x, boss.y, boss.z, 160, col('#fff0c0'), 24, .6); }
      if (once(land + .95)) forget(); // nothing may hide the wounds and the fall
      for (let j = 0; j < 5; j++) if (once(land + 1.0 + j * .42)) wound(j);
      if (t > land && t < hit && Math.random() < raw * 34) { const p = wounds[Math.floor(Math.random() * wounds.length)]; if (p) fx.bleed(p.x, p.y * (1 - F.fall) + lie * F.fall, p.z, -d.x * .5 + rnd(-.3, .3), .5, -d.z * .5 + rnd(-.3, .3), 9, 9); }
      if (once(down)) snd('roar', 1);
      F.fall = t < down ? 0 : t < hit ? ((t - down) / (hit - down)) ** 2.4 : 1 - .05 * Math.sin(Math.min(1, (t - hit) / .5) * Math.PI);
      if (once(hit)) { const q = lying(); snd('mega'); snd('boom'); fx.bump(1); dust(fx, q.x, 0, q.z, 11, '#b89a78', 13); fx.crack(q.x, 0, q.z, 9, 'earth', 6); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; fx.bleed(q.x + Math.cos(a) * 1.5, 1, q.z + Math.sin(a) * 1.5, Math.cos(a), .7, Math.sin(a), 16, 9); } fx.pool(q.x, q.z, 6.4, 7, .6); for (let i = 0; i < 6; i++) fx.pool(q.x + rnd(-6, 6), q.z + rnd(-6, 6), rnd(.8, 2.2), 6); }
      if (gone) { sunk = Math.min(1, sunk + raw / 2.2); const q = lying(); if (Math.random() < raw * 60) { fx.sparks(q.x + rnd(-3, 3), rnd(.3, 2.4), q.z + rnd(-3, 3), 4, col(Math.random() < .5 ? '#ffd86a' : '#a86aff'), 2.5, .5, -7, 1.6); } if (sunk >= 1) F.gone = true; }
      F.dark = t < land + 1.6 ? 1 : Math.max(0, 1 - (t - land - 1.6) * .8);
      return t < .14 ? .05 : t < FIN.cast ? .75 : t < land ? FIN.slow : t < land + .1 ? .04 : t < land + .95 ? 1.15 : t < down ? .22 : t < hit ? .42 : t < hit + .7 ? .35 : Math.min(1, .35 + (t - hit - .7) * .6);
    },
    body: r => { const k = F.fall, sh = t > land && t < down ? Math.exp(-(t - land) * .8) * .2 : 0, back = t > land ? 3.4 * Math.min(1, ease(clamp((t - land) / .9)) * .35 + k * .65) : 0; r.position.set(boss.x + d.x * back + rnd(-sh, sh), boss.y * (1 - k) + lie * k - sunk * 1.6, boss.z + d.z * back + rnd(-sh, sh)); r.rotation.order = 'YXZ'; r.rotation.y = Math.atan2(-d.x, -d.z); r.rotation.x = -k * 1.5; r.scale.setScalar(1 - sunk * .55); },
    camera: (c, boxes) => {
      const s = size(), P = v3(), L = v3(), put = (b: THREE.Vector3, f: number, side: number, y: number) => P.copy(b).addScaledVector(d, f).addScaledVector(u, side).setY(y); let fov = 50;
      if (t < FIN.cast) { const k = t / FIN.cast; put(hero, 8.5 - k * 1.2, 4.6 - k * 1.6, 1.2 + k); L.copy(hero).setY(1.0 * s + .4); }
      else if (t < land) { const k = (t - FIN.cast) / (land - FIN.cast); put(hero, -9 - k * 2, 6.5 - k * 1.5, 8.6 - k); L.copy(hero).lerp(boss, .62).setY(4.4); fov = 58; }
      else if (t < down) { const k = (t - land) / (down - land), a = -.95 + k * 1.25, R = 12.5 - k * 2.5; P.set(boss.x - (d.x * Math.cos(a) - u.x * Math.sin(a)) * R, 2.4 + k * 1.6, boss.z - (d.z * Math.cos(a) - u.z * Math.sin(a)) * R); L.copy(boss); L.y = Math.max(3.4, boss.y); fov = 54; }
      else { const k = clamp((t - down) / 5), q = lying(); put(q, 1.5 - k * 3, 12.5 - k * 1.5, 1.5 + ease(k) * 4.5); const y = Math.max(1.2, boss.y * (1 - F.fall)); L.copy(q).lerp(boss, 1 - F.fall).setY(y); fov = 52; }
      const D = P.clone().sub(L), l = D.length(); D.divideScalar(l); const free = Math.max(4, Math.min(l, sight(boxes, L.x, L.y, L.z, D.x, D.y + .001, D.z, l + .4) - .4)); P.copy(L).addScaledVector(D, free); P.y = Math.max(.7, P.y); c.position.copy(P); if (c.aspect < 1) fov += 16; c.fov = fov; c.lookAt(L);
    },
    dissolve: () => { gone = true; const q = lying(); for (let i = 0; i < 5; i++) later(i * 260, () => { fx.sparks(q.x + rnd(-3, 3), 1.2, q.z + rnd(-3, 3), 40, col('#ffd86a'), 6, .55, -7, 1.7); fx.ring(q.x, .2, q.z, 5 + i * 2, '#ffe08a', .8, .8); }); snd('p9', .7); },
  };
  return F;
}
