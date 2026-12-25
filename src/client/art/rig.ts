import { A } from '../../shared/protocol';
export type C = CanvasRenderingContext2D;
export const INK = '#1c1426';
/** Joint angles for one frame. All characters share this, so artwork can change without touching gameplay. */
export interface Pose { y: number; lean: number; leg: number; arm: number; back: number; sq: number; rot: number; tuck: number; blink: boolean }
export const FRAMES: Record<number, number> = { [A.idle]: 6, [A.walk]: 8, [A.run]: 8, [A.jump]: 1, [A.attack]: 5, [A.special]: 6, [A.hurt]: 1, [A.ko]: 1, [A.cheer]: 6, [A.wind]: 2, [A.cast]: 2, [A.intro]: 1, [A.dead]: 1, [A.stun]: 2 };
/** Seconds one loop (or one-shot) lasts. */
export const LENGTH: Record<number, number> = { [A.idle]: 1.1, [A.walk]: .72, [A.run]: .46, [A.jump]: 1, [A.attack]: .28, [A.special]: .55, [A.hurt]: 1, [A.ko]: 1, [A.cheer]: .7, [A.wind]: .2, [A.cast]: .3, [A.intro]: 1, [A.dead]: 1, [A.stun]: .3 };
export const ONCE = new Set<number>([A.attack, A.special]);

export function pose(a: number, f: number): Pose {
  const s = Math.sin(f * Math.PI * 2), co = Math.abs(Math.cos(f * Math.PI * 2));
  const p: Pose = { y: 0, lean: 0, leg: 0, arm: .35, back: -.25, sq: 1, rot: 0, tuck: 0, blink: false };
  const swing = f < .35 ? -(f / .35) : -1 + Math.min(1, (f - .35) / .25) * 2;
  switch (a) {
    case A.idle: p.y = s * 1.6; p.sq = 1 + s * .014; p.arm = .4 + s * .08; p.blink = f > .8; break;
    case A.walk: p.leg = s * .5; p.y = -co * 3; p.arm = .3 - s * .4; p.back = s * .5; p.lean = .04; break;
    case A.run: p.leg = s * .95; p.y = -co * 8; p.arm = .5 - s * .9; p.back = s * .9; p.lean = .2; break;
    case A.jump: p.leg = .55; p.tuck = 7; p.arm = 2.3; p.back = -1.5; p.sq = 1.05; break;
    case A.attack: p.arm = 1.5 + swing * 1.25; p.lean = swing * .2; p.back = -.6 - swing * .4; p.leg = .35 * swing; break;
    case A.special: p.arm = f < .3 ? 2.9 : 1.55 - Math.sin(f * 9) * .12; p.back = f < .3 ? -2.9 : -1.3; p.y = f < .3 ? -8 : 0; p.sq = f < .3 ? 1.08 : .96; p.lean = f < .3 ? -.14 : .16; p.leg = .4; break;
    case A.hurt: p.lean = -.35; p.arm = 1.9; p.back = -1.6; p.leg = -.3; p.blink = true; break;
    case A.ko: p.rot = -Math.PI / 2; p.arm = 2.6; p.back = -.4; p.blink = true; break;
    case A.cheer: p.y = -Math.abs(s) * 14; p.arm = 2.8 + s * .2; p.back = -2.7 - s * .2; break;
    case A.wind: p.arm = -1.1 + s * .06; p.lean = -.16; p.sq = .95; break;
    case A.cast: case A.intro: p.arm = 2.7 + s * .1; p.back = -2.6 - s * .1; p.sq = 1.03; break;
    case A.stun: p.lean = s * .1 - .1; p.arm = .1; p.back = -.1; p.blink = true; break;
  }
  return p;
}
type Path = (c: C) => void;
export function shape(c: C, fill: string | CanvasGradient, path: Path, line = 3) {
  c.beginPath(); path(c); c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
}
export const ell = (x: number, y: number, rx: number, ry: number): Path => c => c.ellipse(x, y, rx, ry, 0, 0, 7);
export const box = (x: number, y: number, w: number, h: number, r = 3): Path => c => c.roundRect(x, y, w, h, r);
export const poly = (...p: number[]): Path => c => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
/** Two points for a straight limb, three for a bent one. */
export function limb(c: C, col: string, w: number, ...p: number[]) {
  const go = () => { c.beginPath(); c.moveTo(p[0], p[1]); if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]); else c.lineTo(p[2], p[3]); c.stroke(); };
  c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = w + 5; go(); c.strokeStyle = col; c.lineWidth = w; go();
}
export function line(c: C, col: string, w: number, path: Path) { c.beginPath(); path(c); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
