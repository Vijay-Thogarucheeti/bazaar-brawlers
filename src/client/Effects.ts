import { HORIZON } from './art/backdrops';
import { C, INK } from './art/rig';
interface Bit { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; r: number; col: string; paper: boolean }
interface Word { x: number; y: number; t: number; text: string; col: string; size: number }
interface Ring { x: number; y: number; t: number; life: number; r: number; col: string; w: number; fill: boolean }
/** Particles, damage numbers, shockwaves and screen shake. Looks only; never changes the game. */
export class Effects {
  bits: Bit[] = []; words: Word[] = []; rings: Ring[] = []; beams: { x: number; y: number; f: number; t: number; col: string; len: number }[] = [];
  shake = 0; flash = 0; allowShake = true;
  burst(x: number, y: number, n: number, cols: string[], sp = 220, r = 5, paper = false, g = 500) {
    if (this.bits.length > 420) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (.3 + Math.random() * .7); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .35, g, t: 0, life: .35 + Math.random() * .5, r: r * (.5 + Math.random() * .7), col: cols[i % cols.length], paper }); }
  }
  word(x: number, y: number, text: string, col: string, size = 20) { if (this.words.length > 50) this.words.shift(); this.words.push({ x: x + (Math.random() - .5) * 26, y, t: 0, text, col, size }); }
  ring(x: number, y: number, r: number, col: string, life = .45, w = 9, fill = false) { this.rings.push({ x, y, t: 0, life, r, col, w, fill }); }
  bump(v: number) { if (this.allowShake) this.shake = Math.min(16, Math.max(this.shake, v)); }
  update(dt: number) {
    for (const b of this.bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    for (const list of [this.words, this.rings, this.beams]) for (const o of list) o.t += dt;
    this.bits = this.bits.filter(b => b.t < b.life); this.words = this.words.filter(w => w.t < .85); this.rings = this.rings.filter(r => r.t < r.life); this.beams = this.beams.filter(b => b.t < .3);
    this.shake = Math.max(0, this.shake - dt * 34); this.flash = Math.max(0, this.flash - dt * 2.5);
  }
  /** Flat circles on the street, drawn under the characters. */
  drawFloor(c: C, cam: number) {
    for (const r of this.rings) {
      const k = r.t / r.life, s = r.r * (.25 + .75 * k); c.beginPath(); c.ellipse(r.x - cam, HORIZON + r.y, s, s * .66, 0, 0, 7);
      if (r.fill) { c.globalAlpha = (1 - k) * .4; c.fillStyle = r.col; c.fill(); } c.globalAlpha = 1 - k; c.strokeStyle = r.col; c.lineWidth = r.w * (1 - k) + 1; c.stroke();
    }
    c.globalAlpha = 1;
  }
  draw(c: C, cam: number) {
    for (const b of this.beams) { const k = 1 - b.t / .3, x = b.x - cam - (b.f > 0 ? 0 : b.len), y = HORIZON + b.y - 44; c.globalAlpha = k; c.fillStyle = b.col; c.fillRect(x, y - 7 * k, b.len, 14 * k); c.fillStyle = '#fff'; c.fillRect(x, y - 2, b.len, 4); }
    for (const b of this.bits) {
      const k = 1 - b.t / b.life, x = b.x - cam, y = HORIZON + b.y; c.globalAlpha = Math.min(1, k * 2); c.fillStyle = b.col;
      if (b.paper) { c.save(); c.translate(x, y); c.rotate(b.t * 9 + b.r); c.fillRect(-b.r, -b.r * .45, b.r * 2, b.r * .9); c.restore(); } else { c.beginPath(); c.arc(x, y, b.r * (.4 + k * .6), 0, 7); c.fill(); }
    }
    c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 5;
    for (const w of this.words) { const k = w.t / .85, x = w.x - cam, y = HORIZON + w.y - k * 46; c.globalAlpha = k > .6 ? (1 - k) / .4 : 1; c.font = `${w.size * (k < .12 ? .6 + k * 5 : 1.15 - k * .15)}px Bungee, sans-serif`; c.strokeText(w.text, x, y); c.fillStyle = w.col; c.fillText(w.text, x, y); }
    c.globalAlpha = 1;
  }
}
