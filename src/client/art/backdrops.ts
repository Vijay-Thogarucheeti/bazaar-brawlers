import { box, C, ell, poly } from './rig';
/** Three parallax layers per level, painted once into canvases and then only scrolled. */
export const HORIZON = 322, VIEW_H = 540;
const W = 1440;
interface Layer { img: HTMLCanvasElement; speed: number }
type Path = (c: C) => void;
const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const layer = (h: number, f: Path) => { const k = document.createElement('canvas'); k.width = W; k.height = h; f(k.getContext('2d')!); return k; };
const put = (c: C, col: string | CanvasGradient, f: Path, alpha = 1) => { c.globalAlpha = alpha; c.beginPath(); f(c); c.fillStyle = col; c.fill(); c.globalAlpha = 1; };
const glow = (c: C, x: number, y: number, r: number, col: string, a = .5) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'transparent'); put(c, g, ell(x, y, r, r), a); };
const fade = (c: C, h: number, ...cols: string[]) => { const g = c.createLinearGradient(0, 0, 0, h); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); c.fillStyle = g; c.fillRect(0, 0, W, VIEW_H); };
const stroke = (c: C, col: string, w: number, f: Path) => { c.beginPath(); f(c); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

function market(): Layer[] {
  const r = seeded(77);
  const sky = layer(VIEW_H, c => {
    fade(c, HORIZON, '#0c2a3a', '#1f5c66', '#e07a4f'); glow(c, 980, 330, 420, '#ffb36b', .55);
    for (let i = 0; i < 26; i++) {
      const x = i * 58 - 20, h = 70 + r() * 120; put(c, i % 3 ? '#15424f' : '#1a4c57', box(x, HORIZON - h, 54 + r() * 24, h + 10, 2));
      for (let k = 0; k < h / 24; k++) if (r() > .4) put(c, r() > .5 ? '#f7b267' : '#7fc8b8', box(x + 8 + (k % 3) * 14, HORIZON - h + 12 + k * 18, 7, 9, 1));
      if (i % 4 === 0) put(c, '#15424f', poly(x + 12, HORIZON - h, x + 27, HORIZON - h - 34, x + 42, HORIZON - h));
    }
  });
  const mid = layer(VIEW_H, c => {
    const cols = ['#b83b5e', '#e0913a', '#2a8c82', '#8e4585', '#cf5c36'];
    for (let i = 0; i < 8; i++) {
      const x = i * 180, h = 190 + r() * 60, y = HORIZON + 6 - h, col = cols[i % 5], a = y + h - 96; put(c, ['#3a2140', '#24394f', '#44283a'][i % 3], box(x + 4, y, 172, h)); put(c, '#000', box(x + 4, y, 172, 14), .2);
      for (let k = 0; k < 3; k++) { const lit = r() > .35, wx = x + 18 + k * 52; put(c, lit ? '#ffcf7d' : '#1c2536', box(wx, y + 26, 36, 38)); if (lit) { glow(c, wx + 18, y + 45, 46, '#ffb347', .35); put(c, '#3a2140', box(wx + 16, y + 26, 3, 38, 0)); if (r() > .5) put(c, '#7a3b3b', ell(wx + 26, y + 57, 6, 8)); } }
      // a stall with a striped awning
      put(c, '#1b1524', box(x + 14, a + 22, 152, 80, 0)); put(c, '#ffd58a', box(x + 20, a + 34, 140, 34, 2)); for (let k = 0; k < 7; k++) put(c, ['#e4572e', '#7bb32e', '#f2a900', '#c2255c'][Math.floor(r() * 4)], ell(x + 32 + k * 19, a + 66, 9, 8)); put(c, '#5b3a29', box(x + 12, a + 70, 156, 30, 2));
      for (let k = 0; k < 8; k++) { const sx = x + 4 + k * 21.5; put(c, k % 2 ? '#fff0d0' : col, c => { c.moveTo(sx, a); c.lineTo(sx + 22, a); c.lineTo(sx + 22, a + 26); c.arc(sx + 11, a + 26, 11, 0, Math.PI); c.closePath(); }); }
    }
    for (let s = 0; s < 3; s++) {
      const y0 = 70 + s * 34; stroke(c, '#0a1a24', 2.5, c => { for (let i = 0; i < 6; i++) { c.moveTo(i * 240, y0); c.quadraticCurveTo(i * 240 + 120, y0 + 64, i * 240 + 240, y0); } });
      for (let i = 0; i < 18; i++) { const t = ((i % 3) + .5) / 3, x = Math.floor(i / 3) * 240 + t * 240, y = y0 + 4 * t * (1 - t) * 32, col = ['#ff6b4a', '#ffc145', '#ff8fab'][(i + s) % 3]; glow(c, x, y + 16, 44, col); put(c, col, ell(x, y + 16, 12, 14)); put(c, '#fff3c4', ell(x, y + 18, 5, 8)); put(c, '#4b2030', box(x - 6, y + 1, 12, 4, 1)); }
    }
  });
  const street = layer(230, c => {
    fade(c, 230, '#31545c', '#1d3a48', '#142b38'); put(c, '#4c6b6d', box(0, 0, W, 9, 0));
    for (let y = 0; y < 7; y++) for (let i = -1; i < 24; i++) stroke(c, 'rgba(10,26,36,.35)', 2, box(i * 60 + (y % 2) * 30, 12 + y * 13 + y * y * 2.4, 58, 16 + y * 5, 8));
    for (let i = 0; i < 12; i++) { const w = 50 + r() * 70, x = 130 + r() * (W - 260), y = 40 + r() * 160; put(c, '#6fb7b7', ell(x, y, w, w * .16), .5); put(c, ['#ff8a5c', '#ffc145', '#ff8fab'][i % 3], ell(x + 10, y, w * .4, w * .06), .55); }
  });
  return [{ img: sky, speed: .15 }, { img: mid, speed: .55 }, { img: street, speed: 1 }];
}

function station(): Layer[] {
  const r = seeded(31);
  const sky = layer(VIEW_H, c => {
    fade(c, HORIZON, '#261a35', '#5b2a46', '#c4584a'); glow(c, 400, 300, 380, '#ff9a62'); for (let i = 0; i < 40; i++) put(c, '#fbe3c0', ell(r() * W, r() * 170, 1 + r(), 1 + r()));
    for (let i = 0; i < 9; i++) { const x = i * 160, h = 80 + r() * 90; put(c, '#3a1f3b', box(x, HORIZON - h, 120, h, 0)); put(c, '#3a1f3b', box(x + 20, HORIZON - h - 60, 16, 70, 0)); for (let k = 0; k < 4; k++) put(c, '#e8b7a0', ell(x + 30 + k * 18, HORIZON - h - 74 - k * 16, 16 + k * 7, 11 + k * 4), .25); }
  });
  const mid = layer(VIEW_H, c => {
    for (let i = 0; i < 3; i++) { // the stopped night train
      const x = i * 480 + 8; put(c, '#8c2f39', box(x, 168, 462, 146, 12)); put(c, '#5e1d28', box(x, 262, 462, 52, 4)); put(c, '#e7b84b', box(x, 254, 462, 7, 0)); put(c, '#3b1822', box(x + 6, 156, 450, 16, 8));
      for (let k = 0; k < 7; k++) { const wx = x + 22 + k * 62, lit = r() > .3; put(c, lit ? '#ffd98a' : '#22182a', box(wx, 186, 44, 52, 6)); if (lit) { glow(c, wx + 22, 212, 48, '#ffb347', .3); if (r() > .45) { put(c, '#4b2a3a', ell(wx + 22, 218, 8, 9)); put(c, '#4b2a3a', box(wx + 10, 226, 24, 12, 5)); } } }
      for (let k = 0; k < 6; k++) { put(c, '#1a1220', ell(x + 50 + k * 72, 314, 20, 20)); put(c, '#9aa7b3', ell(x + 50 + k * 72, 314, 7, 7)); }
    }
    for (let i = 0; i < 4; i++) { // iron arches, with a clock or a departure board
      const x = i * 360, m = x + 180, arch: Path = c => { c.moveTo(x, 330); c.lineTo(x, 110); c.arc(m, 110, 180, Math.PI, 0); c.lineTo(x + 360, 330); }; stroke(c, '#1c2438', 16, arch); stroke(c, '#34405f', 5, arch); put(c, '#1c2438', box(x - 16, 300, 32, 32));
      if (i % 2 === 0) { stroke(c, '#1c2438', 5, c => { c.moveTo(m, 0); c.lineTo(m, 50); }); glow(c, m, 84, 90, '#ffe3a3'); put(c, '#c99a3b', ell(m, 84, 36, 36)); put(c, '#fdf6e3', ell(m, 84, 29, 29)); stroke(c, '#1c1426', 4, c => { c.moveTo(m, 84); c.lineTo(m, 62); c.moveTo(m, 84); c.lineTo(m + 14, 92); }); }
      else { put(c, '#22304f', box(m - 80, 34, 160, 34, 4)); for (let k = 0; k < 7; k++) put(c, '#ffc145', box(m - 68 + k * 20, 46, 13, 10, 1)); }
    }
  });
  const street = layer(230, c => {
    fade(c, 230, '#8a6a63', '#5f4650', '#3c2c3c'); put(c, '#ffc145', box(0, 8, W, 7, 0));
    for (let y = 0; y < 6; y++) { const yy = 20 + y * 18 + y * y * 3; stroke(c, 'rgba(28,20,38,.3)', 2, c => { c.moveTo(0, yy); c.lineTo(W, yy); for (let i = 0; i < 18; i++) { const x = i * 80 + (y % 2) * 40; c.moveTo(x, yy); c.lineTo(x, yy + 21 + y * 6); } }); }
    for (let i = 0; i < 26; i++) { c.save(); c.translate(20 + r() * (W - 40), 30 + r() * 180); c.rotate(r() * 6); put(c, i % 2 ? '#e8cfa0' : '#c98b6b', box(-9, -4, 18, 8, 1), .7); c.restore(); } for (let i = 0; i < 5; i++) put(c, '#ffe3a3', ell(i * 288 + 140, 90, 130, 48), .13);
  });
  return [{ img: sky, speed: .12 }, { img: mid, speed: .6 }, { img: street, speed: 1 }];
}

function loom(): Layer[] {
  const r = seeded(9), threads = ['#ff8fab', '#ffd166', '#7de2d1', '#fff4dc'];
  const sky = layer(VIEW_H, c => {
    fade(c, HORIZON, '#2b2463', '#7a4a9e', '#f0a3b5'); for (let i = 0; i < 70; i++) put(c, '#fff', ell(r() * W, r() * 200, r() * 1.8, r() * 1.8)); glow(c, 720, 150, 330, '#fff1d6'); put(c, '#fff1d6', ell(720, 150, 104, 104)); for (const [x, y, a, b] of [[690, 130, 22, 18], [752, 176, 30, 22], [745, 108, 12, 10]]) put(c, '#d9a9b8', ell(x, y, a, b), .25);
    for (let i = 0; i < 26; i++) put(c, i % 2 ? '#f7c6cf' : '#c78fc0', ell(i * 58, HORIZON - 8 + r() * 24, 70 + r() * 40, 20 + r() * 20), .55);
  });
  const mid = layer(VIEW_H, c => {
    for (let i = 0; i < 3; i++) { // giant looms, and a spool beside each
      const x = i * 480 + 40; for (let k = 0; k < 30; k++) { c.globalAlpha = .6; stroke(c, threads[k % 4], 2, c => { c.moveTo(x + 22 + k * 11.6, 20); c.lineTo(x + 22 + k * 11.6, 300); }); c.globalAlpha = 1; }
      for (let k = 0; k < 9; k++) for (let j = 0; j < 14; j++) if ((k + j) % 3 && r() > .2) put(c, ['#c2255c', '#e0a72e', '#2a8c82'][(k + j) % 3], box(x + 22 + j * 25, 208 + k * 10, 23, 9, 1));
      for (const [bx, by, bw, bh] of [[x, 0, 20, 330], [x + 372, 0, 20, 330], [x - 14, 14, 420, 18], [x - 14, 290, 420, 20]]) put(c, '#4b2a5c', box(bx, by, bw, bh, 5)); put(c, '#6b3d80', box(x + 4, 0, 6, 330, 2));
      const sx = x + 420; put(c, '#e8b08a', box(sx - 20, 222, 40, 96, 4)); put(c, ['#e4572e', '#12a5a0', '#f2a900'][i], box(sx - 26, 236, 52, 68, 10)); c.globalAlpha = .2; stroke(c, '#000', 3, c => { for (let k = 0; k < 6; k++) { c.moveTo(sx - 25, 244 + k * 10); c.lineTo(sx + 25, 240 + k * 10); } }); c.globalAlpha = 1; put(c, '#e8b08a', ell(sx, 222, 30, 8));
    }
  });
  const street = layer(230, c => {
    fade(c, 230, '#8a4f8f', '#5c3478', '#3d2360'); put(c, '#ffd166', box(0, 0, W, 6, 0)); put(c, '#c2255c', box(0, 9, W, 9, 0));
    for (let i = 0; i < 24; i++) for (let y = 0; y < 3; y++) { const cx = i * 60 + (y % 2) * 30 + 15, cy = 55 + y * 62, k = 1 + y * .1; put(c, threads[(i + y) % 3], poly(cx, cy - 13 * k, cx + 24 * k, cy, cx, cy + 13 * k, cx - 24 * k, cy), .28); }
    stroke(c, 'rgba(255,255,255,.06)', 1, c => { for (let i = 0; i < 46; i++) { c.moveTo(0, i * 5); c.lineTo(W, i * 5); } });
  });
  return [{ img: sky, speed: .1 }, { img: mid, speed: .5 }, { img: street, speed: 1 }];
}
const made: (Layer[] | undefined)[] = [];
export function drawBackdrop(c: C, level: number, cam: number, vw: number) {
  (made[level] ??= [market, station, loom][level]()).forEach((l, i) => { const o = ((cam * l.speed) % W + W) % W; for (let x = -o; x < vw; x += W) c.drawImage(l.img, Math.round(x), i === 2 ? HORIZON - 10 : 0); });
}
