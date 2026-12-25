import { box, C, ell, INK, limb, line, poly, pose, shape } from './rig';
/** Original hero artwork, drawn as vectors. Replace this file's output with image frames to swap the art. */
interface Look { skin: string; coat: string; legs: string; shoe: string; w: number; h: number; scale: number; head: (c: C, f: number) => void; back?: (c: C, f: number) => void; body?: (c: C) => void; prop: (c: C) => void }
const PI = Math.PI;
const LOOKS: Record<string, Look> = {
  saffron: { skin: '#b86f45', coat: '#e4572e', legs: '#38405f', shoe: '#ffd166', w: 19, h: 32, scale: 1,
    head: c => {
      shape(c, '#2b1a2e', ell(-14, -25, 10, 10));
      shape(c, '#2b1a2e', c => { c.moveTo(-17, 6); c.quadraticCurveTo(-26, -24, 0, -24); c.quadraticCurveTo(19, -22, 16, -8); c.quadraticCurveTo(2, -12, -6, -3); c.quadraticCurveTo(-8, 6, -17, 6); });
      shape(c, '#ffd166', c => { c.moveTo(-19, -7); c.quadraticCurveTo(0, -24, 17, -12); c.lineTo(16, -6); c.quadraticCurveTo(0, -16, -18, 0); c.closePath(); }, 2.5);
    },
    body: c => { shape(c, '#fff4dc', poly(-6, -26, 14, -26, 17, 4, -4, 5), 2.5); shape(c, '#ffd166', box(2, -12, 10, 8), 2); },
    prop: c => { limb(c, '#5b3a29', 4, 0, 0, 0, 18); shape(c, '#3a3f4b', ell(0, 33, 17, 17)); shape(c, '#59606f', ell(0, 33, 11, 11), 0); } },
  dhola: { skin: '#8a5233', coat: '#8e3b8a', legs: '#2d2a4a', shoe: '#e4572e', w: 25, h: 33, scale: 1.12,
    head: c => {
      shape(c, '#ffb627', box(-17, -16, 34, 8, 4));
      for (let i = 0; i < 4; i++) shape(c, ['#ff5d8f', '#12a5a0'][i % 2], ell(-13 + i * 9, -20, 6, 6), 2);
      shape(c, INK, c => { c.moveTo(2, 5); c.quadraticCurveTo(10, 1, 19, 6); c.quadraticCurveTo(11, 11, 2, 5); }, 0);
    },
    body: c => {
      shape(c, '#c9803a', box(-13, -23, 42, 26, 8)); shape(c, '#fff4dc', ell(28, -10, 6, 14)); shape(c, '#fff4dc', ell(-13, -10, 5, 13));
      line(c, '#fff4dc', 2, c => { for (let i = 0; i < 4; i++) { c.moveTo(-8 + i * 9, -22); c.lineTo(-3 + i * 9, 2); c.lineTo(1 + i * 9, -22); } });
    },
    prop: c => { limb(c, '#e8c28a', 4, 0, 0, 0, 24); shape(c, '#e4572e', ell(0, 30, 10, 9)); } },
  patang: { skin: '#d79b6b', coat: '#12a5a0', legs: '#fff4dc', shoe: '#ff5d8f', w: 15, h: 30, scale: .98,
    back: (c, f) => {
      c.save(); c.translate(-20, -28); c.rotate(-.35 + Math.sin(f * PI * 2) * .06);
      shape(c, '#ff5d8f', poly(0, -34, 25, 0, 0, 38, -25, 0)); shape(c, '#ffd166', poly(0, -34, 25, 0, 0, 0), 0); shape(c, '#12a5a0', poly(0, 38, -25, 0, 0, 0), 0);
      line(c, INK, 2, c => { c.moveTo(0, -34); c.lineTo(0, 38); c.moveTo(-25, 0); c.lineTo(25, 0); }); c.restore();
    },
    head: (c, f) => {
      shape(c, '#3a2230', c => { c.moveTo(-16, 2); c.quadraticCurveTo(-22, -22, 0, -20); c.lineTo(8, -27); c.lineTo(9, -18); c.lineTo(18, -19); c.quadraticCurveTo(14, -8, 6, -8); c.quadraticCurveTo(-8, -10, -10, 3); c.closePath(); });
      for (const [col, w] of [[INK, 11], ['#ff5d8f', 7]] as const) line(c, col, w, c => { c.moveTo(-4, 16); c.quadraticCurveTo(-24, 12, -40, 20 + Math.sin(f * PI * 2) * 6); });
    },
    prop: c => { shape(c, '#ffd166', box(-7, 2, 14, 13, 3)); line(c, '#e4572e', 2, c => { c.moveTo(-6, 6); c.lineTo(6, 6); c.moveTo(-6, 11); c.lineTo(6, 11); }); } },
  nectar: { skin: '#c98a5a', coat: '#fff4dc', legs: '#f2a900', shoe: '#4a2c17', w: 19, h: 33, scale: 1,
    head: (c, f) => {
      c.globalAlpha = .5; shape(c, '#f7e3b0', poly(-18, -10, -21, 15, 0, 20, 21, 15, 19, -10), 2); c.globalAlpha = 1;
      shape(c, '#e8c27a', ell(0, -11, 29, 7)); shape(c, '#e8c27a', c => { c.moveTo(-14, -12); c.quadraticCurveTo(-12, -29, 0, -29); c.quadraticCurveTo(13, -29, 14, -12); c.closePath(); });
      line(c, '#4a2c17', 4, c => { c.moveTo(-13, -15); c.quadraticCurveTo(0, -11, 13, -15); });
      for (let i = 0; i < 3; i++) { const a = f * PI * 2 + i * 2.1, x = Math.cos(a) * 34, y = -10 + Math.sin(a) * 14; shape(c, '#ffffff', ell(x - 1, y - 5, 3, 3), 1); shape(c, '#f2a900', ell(x, y, 5, 4), 2); }
    },
    body: c => line(c, '#f2a900', 4, c => { c.moveTo(-16, -8); c.lineTo(17, -8); c.moveTo(-17, 0); c.lineTo(18, 0); }),
    prop: c => { shape(c, '#8d99a6', box(-8, 4, 16, 20, 4)); shape(c, '#5d6975', poly(-6, 24, 6, 24, 13, 34, 3, 32)); shape(c, '#b0713a', box(-14, 7, 7, 14, 2), 2); } },
  kanch: { skin: '#e2a97e', coat: '#3d7dd8', legs: '#4b2e39', shoe: '#1f2f56', w: 17, h: 31, scale: 1,
    head: c => {
      for (const [col, w] of [[INK, 11], ['#c8442c', 7]] as const) line(c, col, w, c => { c.moveTo(-15, 5); c.quadraticCurveTo(-24, 16, -19, 28); });
      shape(c, '#c8442c', c => { c.moveTo(-15, 9); c.quadraticCurveTo(-26, -20, 0, -21); c.quadraticCurveTo(18, -20, 15, -6); c.quadraticCurveTo(0, -12, -8, -4); c.quadraticCurveTo(-6, 4, -15, 9); });
      c.globalAlpha = .8; shape(c, '#a8f0e4', box(0, -5, 19, 9, 4), 2.5); c.globalAlpha = 1;
    },
    body: c => shape(c, '#6b4a35', poly(-8, -22, 13, -22, 15, 6, -7, 6), 2.5),
    prop: c => {
      limb(c, '#c3ccd6', 3, 0, -10, 0, 34); const g = c.createRadialGradient(-3, 40, 1, 0, 43, 15);
      g.addColorStop(0, '#fff'); g.addColorStop(.4, '#ffc46b'); g.addColorStop(1, '#ff7a3d'); shape(c, g, ell(0, 43, 12, 13));
    } },
  tick: { skin: '#e0ad84', coat: '#b0713a', legs: '#2f4858', shoe: '#3c2415', w: 17, h: 28, scale: .95,
    back: (c, f) => {
      shape(c, '#d9a441', ell(-17, -44, 5, 4), 2); shape(c, '#d9a441', ell(-17, -20, 21, 21)); shape(c, '#fff4dc', ell(-17, -20, 15, 15), 2);
      line(c, INK, 3, c => { c.moveTo(-17, -20); c.lineTo(-17 + Math.cos(f * PI * 2) * 11, -20 + Math.sin(f * PI * 2) * 11); c.moveTo(-17, -20); c.lineTo(-17, -28); });
    },
    head: c => {
      shape(c, '#2f4858', c => { c.moveTo(-17, -6); c.quadraticCurveTo(-15, -23, 2, -21); c.quadraticCurveTo(15, -20, 16, -9); c.lineTo(27, -6); c.lineTo(16, -3); c.closePath(); });
      shape(c, '#e9e4d8', c => { c.moveTo(4, 5); c.quadraticCurveTo(14, 1, 24, 9); c.quadraticCurveTo(14, 14, 4, 9); c.closePath(); }, 2);
    },
    body: c => { line(c, '#3c2415', 5, c => { c.moveTo(-10, -26); c.lineTo(12, 2); }); shape(c, '#d9a441', ell(5, -6, 4, 4), 2); },
    prop: c => { limb(c, '#9aa7b3', 5, 0, 0, 0, 24); shape(c, '#9aa7b3', poly(-9, 24, 9, 24, 11, 38, 4, 38, 3, 31, -3, 31, -4, 38, -11, 38)); } },
  marigold: { skin: '#9c5f3c', coat: '#4b9b4a', legs: '#7b2d5b', shoe: '#ff9f1c', w: 19, h: 33, scale: 1,
    head: c => {
      shape(c, '#22172b', c => { c.moveTo(-15, -6); c.quadraticCurveTo(-4, -26, 14, -10); c.quadraticCurveTo(0, -10, -7, 2); c.lineTo(-9, 32); c.quadraticCurveTo(-25, 30, -22, 6); c.closePath(); });
      for (let i = 0; i < 5; i++) { const a = PI + .3 + i * .6, x = Math.cos(a) * 17, y = -3 + Math.sin(a) * 16; shape(c, i % 2 ? '#ff5d8f' : '#ff9f1c', ell(x, y, 7, 7), 2); shape(c, '#ffe08a', ell(x, y, 2.5, 2.5), 0); }
    },
    body: c => { for (let i = 0; i < 7; i++) { const t = i / 6; shape(c, i % 2 ? '#ffd166' : '#ff9f1c', ell(-13 + t * 28, -24 + Math.sin(t * PI) * 24, 5.5, 5.5), 2); } },
    prop: c => {
      line(c, INK, 3, c => { c.moveTo(-11, 11); c.quadraticCurveTo(0, -8, 11, 11); }); shape(c, '#c99255', poly(-13, 12, 13, 12, 9, 29, -9, 29));
      for (let i = 0; i < 4; i++) shape(c, ['#ff9f1c', '#ff5d8f'][i % 2], ell(-9 + i * 6, 11, 5, 5), 2);
    } },
  brine: { skin: '#c47f56', coat: '#2b6777', legs: '#e9d8a6', shoe: '#1d3f49', w: 24, h: 34, scale: 1.1,
    head: c => {
      shape(c, '#f1ede2', c => { c.moveTo(-13, 0); c.quadraticCurveTo(-12, 24, 6, 25); c.quadraticCurveTo(21, 20, 17, 3); c.quadraticCurveTo(8, 9, -2, 2); c.closePath(); });
      shape(c, '#ff7f50', c => { c.moveTo(-30, 0); c.quadraticCurveTo(-16, -7, -15, -10); c.quadraticCurveTo(-10, -27, 3, -26); c.quadraticCurveTo(16, -23, 17, -9); c.lineTo(23, -5); c.quadraticCurveTo(0, -11, -30, 0); });
    },
    body: c => { line(c, '#ff7f50', 6, c => { c.moveTo(-8, -30); c.lineTo(-6, -14); c.moveTo(12, -30); c.lineTo(12, -14); }); shape(c, '#ff7f50', poly(-12, -14, 17, -14, 20, 5, -13, 5), 2.5); },
    prop: c => {
      limb(c, '#a8774a', 5, 0, -22, 0, 42);
      for (const [col, w] of [[INK, 10], ['#cfd8dc', 5]] as const) line(c, col, w, c => { c.moveTo(0, 40); c.lineTo(0, 50); c.quadraticCurveTo(14, 58, 16, 42); });
    } },
  pip: { skin: '#e8b890', coat: '#d6336c', legs: '#fff3b0', shoe: '#5c2a83', w: 15, h: 23, scale: .8,
    head: (c, f) => {
      const w = Math.sin(f * PI * 2) * 4;
      shape(c, '#5c2a83', c => { c.moveTo(-12, -14); c.quadraticCurveTo(-30, -26, -34, -8 + w); c.quadraticCurveTo(-24, -12, -16, -4); c.closePath(); });
      shape(c, '#5c2a83', c => { c.moveTo(-16, 8); c.quadraticCurveTo(-24, -20, 0, -21); c.quadraticCurveTo(17, -20, 16, -8); c.quadraticCurveTo(2, -13, -6, -4); c.quadraticCurveTo(-7, 6, -16, 8); });
      shape(c, '#fff3b0', ell(-34, -7 + w, 6, 6), 2.5);
    },
    body: c => line(c, '#fff3b0', 4, c => { for (let i = 0; i < 3; i++) { c.moveTo(-12, -18 + i * 9); c.lineTo(13, -18 + i * 9); } }),
    prop: c => {
      shape(c, '#12a5a0', poly(-10, 0, 10, 0, 15, 25, -15, 25)); shape(c, '#ffb627', poly(-12, 45, 0, 64, 12, 45)); shape(c, '#f1c27d', ell(0, 36, 15, 14));
      shape(c, INK, ell(-5, 35, 2.5, 3.5), 0); shape(c, INK, ell(6, 35, 2.5, 3.5), 0); shape(c, '#e4572e', ell(0, 42, 4, 3), 0);
    } },
  tuk: { skin: '#a5673f', coat: '#7bb32e', legs: '#33415c', shoe: '#e4572e', w: 17, h: 31, scale: 1,
    head: c => {
      line(c, INK, 3, c => { c.moveTo(-10, 0); c.quadraticCurveTo(-4, 14, 4, 15); });
      shape(c, '#ffe14d', c => { c.moveTo(-18, 1); c.quadraticCurveTo(-20, -23, 0, -24); c.quadraticCurveTo(18, -23, 18, -7); c.lineTo(0, -7); c.closePath(); });
      line(c, '#7bb32e', 5, c => { c.moveTo(-14, -11); c.quadraticCurveTo(0, -17, 16, -11); }); shape(c, '#4cc9f0', box(2, -16, 19, 8, 4), 2.5);
    },
    body: c => { shape(c, '#ffe14d', poly(-14, -26, -4, -26, -6, 4, -16, 4), 2); shape(c, '#ffe14d', poly(8, -26, 14, -26, 17, 4, 9, 4), 2); },
    prop: c => {
      shape(c, '#2a2f3a', ell(0, 24, 21, 21)); shape(c, '#e9ecef', ell(0, 24, 12, 12));
      line(c, INK, 3, c => { for (let i = 0; i < 3; i++) { const a = i * PI / 3, x = Math.cos(a) * 11, y = Math.sin(a) * 11; c.moveTo(x, 24 + y); c.lineTo(-x, 24 - y); } }); shape(c, '#e4572e', ell(0, 24, 4, 4), 2);
    } },
};

/** Feet at 0,0, facing right, about 95 units tall. */
export function drawHero(c: C, id: string, anim: number, f: number) {
  const L = LOOKS[id], p = pose(anim, f), hip = -30 + p.y, sh = hip - L.h;
  c.save(); c.scale(L.scale, L.scale);
  if (p.rot) { c.translate(34, -14); c.rotate(p.rot); }
  const leg = (s: number, x: number) => {
    const a = p.leg * s, fx = x + Math.sin(a) * 24, fy = -5 - Math.max(0, -Math.sin(a)) * 9 - p.tuck;
    limb(c, L.legs, 10, x, hip, x + Math.sin(a) * 14 + 3, (hip + fy) / 2, fx, fy);
    shape(c, L.shoe, c => { c.moveTo(fx - 8, fy - 4); c.quadraticCurveTo(fx + 6, fy - 8, fx + 14, fy + 4); c.lineTo(fx - 8, fy + 5); c.closePath(); });
  };
  leg(-1, -6);
  c.save(); c.translate(0, hip); c.rotate(p.lean); c.scale(2 - p.sq, p.sq); c.translate(0, -hip);
  const arm = (a: number, x: number, front: boolean) => {
    const hx = x + Math.sin(a) * 25, hy = sh + 8 + Math.cos(a) * 25;
    limb(c, L.coat, 9, x, sh + 8, x + Math.sin(a + .35) * 13, sh + 8 + Math.cos(a + .35) * 13, hx, hy);
    if (front) { c.save(); c.translate(hx, hy); c.rotate(-a - .9 * Math.max(0, 1 - Math.abs(a - 1.5))); L.prop(c); c.restore(); }
    shape(c, L.skin, ell(hx, hy, 7, 7), 2.5);
  };
  const atHip = (fn?: (c: C, f: number) => void) => { if (!fn) return; c.save(); c.translate(0, hip); fn(c, f); c.restore(); };
  atHip(L.back); arm(p.back, -9, false);
  shape(c, L.coat, c => { c.moveTo(-L.w + 5, sh + 4); c.quadraticCurveTo(0, sh - 6, L.w - 4, sh + 4); c.quadraticCurveTo(L.w + 4, hip - 10, L.w, hip + 6); c.quadraticCurveTo(0, hip + 12, -L.w, hip + 6); c.quadraticCurveTo(-L.w - 3, hip - 10, -L.w + 5, sh + 4); });
  atHip(L.body);
  c.save(); c.translate(4, sh - 13); c.rotate(-p.lean * .5);
  shape(c, L.skin, ell(0, 0, 17, 17)); shape(c, L.skin, ell(-8, 3, 4, 5), 2);
  if (p.blink) line(c, INK, 2.5, c => { c.moveTo(3, 0); c.lineTo(8, 1); c.moveTo(12, 1); c.lineTo(16, 0); });
  else { shape(c, INK, ell(6, -1, 2.4, 3.6), 0); shape(c, INK, ell(14, -1, 2.2, 3.4), 0); }
  line(c, INK, 2.2, c => { c.moveTo(6, 8); c.quadraticCurveTo(11, anim === 6 || anim === 7 ? 5 : 11, 15, 7); });
  L.head(c, f); c.restore();
  arm(p.arm, 8, true); c.restore(); leg(1, 6); c.restore();
}
