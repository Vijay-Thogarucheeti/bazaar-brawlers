import { drawEnemy } from './art/foes';
import { drawHero } from './art/heroes';
import { C, FRAMES, LENGTH, ONCE } from './art/rig';
/** Draws each animation frame once into an atlas page, then copies it. This is what keeps phones smooth. */
const FW = 250, FH = 230, OX = 115, OY = 190, COLS = 4;
export class SpriteCache {
  private pages = new Map<string, HTMLCanvasElement>(); private w: number; private h: number;
  constructor(private scale: number) { this.w = Math.ceil(FW * scale); this.h = Math.ceil(FH * scale); }
  private page(kind: 'h' | 'e', id: string, anim: number) {
    const key = kind + id + anim, have = this.pages.get(key); if (have) return have;
    const n = FRAMES[anim] ?? 1, s = this.scale, p = document.createElement('canvas'); p.width = this.w * Math.min(COLS, n); p.height = this.h * Math.ceil(n / COLS);
    const c = p.getContext('2d')!;
    for (let i = 0; i < n; i++) { c.setTransform(s, 0, 0, s, (i % COLS) * this.w + OX * s, Math.floor(i / COLS) * this.h + OY * s); (kind === 'h' ? drawHero : drawEnemy)(c, id, anim, (i + .5) / n); }
    this.pages.set(key, p); return p;
  }
  draw(c: C, kind: 'h' | 'e', id: string, anim: number, t: number, x: number, y: number, face: number) {
    const n = FRAMES[anim] ?? 1, k = t / (LENGTH[anim] ?? 1), i = Math.min(n - 1, Math.floor((ONCE.has(anim) ? Math.min(.999, k) : k % 1) * n));
    c.save(); c.translate(x, y); c.scale(face, 1); c.drawImage(this.page(kind, id, anim), (i % COLS) * this.w, Math.floor(i / COLS) * this.h, this.w, this.h, -OX, -OY, FW, FH); c.restore();
  }
}
export function portrait(cv: HTMLCanvasElement, id: string, bg: string) {
  const c = cv.getContext('2d')!, w = cv.width, h = cv.height, s = h / 128; c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(w / 2, h * .55, Math.min(w, h) * .43, 0, 7); c.fill();
  c.translate(w * .45, h * .95); c.scale(s, s); drawHero(c, id, 0, .2);
}
