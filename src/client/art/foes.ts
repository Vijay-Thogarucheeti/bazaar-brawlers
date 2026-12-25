import { A } from '../../shared/protocol';
import { box, C, ell, INK, limb, line, poly, pose, shape } from './rig';
const eye = (c: C, x: number, y: number, r: number, col = '#fff4dc', dx = 2) => { shape(c, col, ell(x, y, r, r), 2.5); shape(c, INK, ell(x + dx, y, r * .42, r * .55), 0); };

/** Ordinary enemies: feet at 0,0, facing right. */
export function drawEnemy(c: C, type: string, anim: number, f: number) {
  const p = pose(anim, f), s = Math.sin(f * 6.283), hit = anim === A.attack, wind = anim === A.wind, ground = -p.y;
  c.save(); c.translate(0, p.y);
  switch (type) {
    case 'crab': {
      for (let i = 0; i < 3; i++) { const a = Math.sin(f * 6.283 + i * 2) * 5; limb(c, '#a83232', 4, -14 + i * 12, -14, -22 + i * 18 + a, -14, -22 + i * 20 + a, ground); }
      const cl = hit ? 26 : wind ? -8 : 8;
      limb(c, '#e05a47', 7, -18, -26, -30, -40, -24, -50 + s * 3); limb(c, '#e05a47', 7, 18, -26, 30 + cl, -34, 32 + cl, -40);
      const claw = (x: number, y: number, r: number) => { c.save(); c.translate(x, y); c.rotate(r); shape(c, '#e05a47', c => { c.moveTo(0, 8); c.quadraticCurveTo(-13, -2, -6, -17); c.lineTo(0, -7); c.lineTo(8, -17); c.quadraticCurveTo(14, 0, 0, 8); }); c.restore(); };
      claw(-24, -52 + s * 3, -.2); claw(35 + cl, -42, hit ? 1.4 : .5);
      shape(c, '#fff4dc', poly(-15, -33, -9, -46, -2, -36, 5, -48, 11, -35), 2.5); shape(c, '#e05a47', ell(0, -22, 27, 16)); shape(c, '#f6b26b', ell(0, -15, 19, 8), 0);
      eye(c, 6, -25, 6); eye(c, 18, -25, 5.5); break;
    }
    case 'puffer': {
      const g = wind ? 1.25 : hit ? .85 : 1 + s * .04; c.translate(0, -30); c.scale(g, g);
      for (let i = 0; i < 9; i++) { const a = i * .7, q = (r: number, d: number) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; shape(c, '#ffd166', poly(...q(22, -.13), ...q(34, 0), ...q(22, .13)), 2); }
      shape(c, '#6d5bd0', poly(-20, 0, -38, -13 + s * 4, -34, 0, -38, 13 + s * 4)); shape(c, '#6d5bd0', ell(0, 0, 25, 24)); shape(c, '#c9c0ff', ell(4, 10, 17, 11), 0);
      eye(c, 6, -7, 7); eye(c, 19, -7, 6); shape(c, '#ff8fab', ell(17, 7, hit ? 8 : 5, hit ? 8 : 4)); break;
    }
    case 'barnacle': {
      limb(c, '#4d6a6d', 17, -14, -26, -16, ground); limb(c, '#4d6a6d', 17, 14, -26, 16, ground); limb(c, '#4d6a6d', 18, -28, -78, -44, -54, -36, -34);
      shape(c, '#6f9195', c => { c.moveTo(-36, -22); c.quadraticCurveTo(-46, -98, 0, -106); c.quadraticCurveTo(46, -98, 38, -22); c.quadraticCurveTo(0, -10, -36, -22); });
      for (const [x, y, r] of [[-20, -84, 11], [-6, -99, 9], [-28, -58, 9], [22, -90, 8]]) { shape(c, '#e9d8c4', ell(x, y, r, r * .85)); shape(c, '#7c4a5b', ell(x, y - 1, r * .45, r * .35), 0); }
      eye(c, 12, -64, 7, '#ffe08a'); eye(c, 28, -64, 6, '#ffe08a'); line(c, INK, 4, c => { c.moveTo(8, -46); c.lineTo(32, -44); });
      const a = wind ? -2.5 : hit ? 1.1 : .5 + s * .1, hx = 26 + Math.sin(a) * 40, hy = -72 + Math.cos(a) * 40;
      limb(c, '#6f9195', 18, 26, -72, hx, hy); shape(c, '#8a5a44', ell(hx, hy, 18, 17)); shape(c, '#e9d8c4', ell(hx + 5, hy - 5, 7, 6), 2); break;
    }
    case 'imp': {
      limb(c, '#33303d', 7, -7, -18, -9 - p.leg * 12, ground); limb(c, '#33303d', 7, 7, -18, 9 + p.leg * 12, ground);
      shape(c, '#ff8a3d', c => { c.moveTo(-15, -38); c.quadraticCurveTo(-24, -56, -12, -64 + s * 4); c.quadraticCurveTo(-9, -54, -2, -56); c.quadraticCurveTo(-2, -70, 8, -76 - s * 4); c.quadraticCurveTo(8, -60, 16, -56); c.quadraticCurveTo(24, -46, 15, -36); });
      shape(c, '#ffd166', ell(0, -46, 9, 10), 0); shape(c, '#33303d', poly(-20, -36, -11, -47, 6, -48, 20, -38, 22, -20, 9, -10, -12, -11, -22, -22));
      line(c, '#ff8a3d', 3, c => { c.moveTo(-14, -20); c.lineTo(-7, -27); c.lineTo(-10, -34); });
      shape(c, '#ffd166', ell(6, -31, 5, wind ? 7 : 5), 0); shape(c, '#ffd166', ell(16, -31, 4, wind ? 7 : 5), 0); limb(c, '#33303d', 6, 14, -22, 24, wind ? -42 : -16); break;
    }
    case 'moth': {
      c.translate(0, -34); const w = Math.sin(f * 12.56) * .35 + .9;
      for (const k of [-1, 1]) { c.save(); c.scale(1, k < 0 ? 1 : .8); c.rotate(-.5 * k * w - .2); shape(c, k < 0 ? '#d8b56a' : '#b98d48', box(-46, -13, 42, 26, 4)); shape(c, '#8c2f39', box(-40, -8, 30, 5, 1), 0); shape(c, INK, ell(-46, 0, 5, 5), 0); c.restore(); }
      shape(c, '#4b3a57', ell(0, 6, 11, 20)); line(c, '#d8b56a', 3, c => { c.moveTo(-9, 6); c.lineTo(9, 6); c.moveTo(-8, 14); c.lineTo(8, 14); });
      shape(c, '#6b5479', ell(4, -14, 13, 12)); eye(c, 8, -15, 6, '#c7f9cc'); line(c, INK, 3, c => { c.moveTo(2, -25); c.quadraticCurveTo(6, -38, 16, -36); }); break;
    }
    case 'trunk': {
      limb(c, '#7a4a35', 15, -12, -28, -14 - p.leg * 10, ground); limb(c, '#7a4a35', 15, 14, -28, 16 + p.leg * 10, ground);
      shape(c, '#3f5b8c', box(-26, -84, 54, 60, 12)); line(c, '#d9a441', 4, c => { c.moveTo(1, -80); c.lineTo(1, -30); });
      const y = hit ? -58 : wind ? -122 : -104 + s * 2, x = hit ? 34 : -6;
      limb(c, '#3f5b8c', 14, -20, -74, x - 26, y + 16); shape(c, '#9b5a3c', box(x - 40, y - 26, 82, 46, 6)); shape(c, '#d9a441', box(x - 40, y - 8, 82, 7, 1), 2); shape(c, '#d9a441', box(x - 6, y - 13, 14, 16, 2), 2.5); shape(c, '#e9ecef', box(x - 32, y - 22, 18, 10, 1), 1.5);
      limb(c, '#3f5b8c', 14, 22, -72, x + 30, y + 18); eye(c, 8, -66, 6, '#ffb4a2'); eye(c, 21, -66, 5, '#ffb4a2'); line(c, INK, 3, c => { c.moveTo(7, -52); c.lineTo(22, -54); }); break;
    }
    case 'puppet': {
      line(c, 'rgba(255,255,255,.55)', 1.5, c => { c.moveTo(-14, -60); c.lineTo(-10, -150); c.moveTo(4, -84); c.lineTo(4, -150); c.moveTo(24, -52); c.lineTo(18, -150); });
      limb(c, '#8c5a7a', 6, -5, -34, -6 - p.leg * 16, ground); limb(c, '#8c5a7a', 6, 6, -34, 7 + p.leg * 16, ground); limb(c, '#c98bb0', 6, -8, -56, -20, -40 + s * 4);
      shape(c, '#f1e3d3', poly(-12, -62, 13, -62, 18, -30, -17, -30)); line(c, '#c2255c', 2.5, c => { for (let i = 0; i < 4; i++) { const y = -56 + i * 7; c.moveTo(-3, y); c.lineTo(5, y + 4); c.moveTo(5, y); c.lineTo(-3, y + 4); } });
      shape(c, '#f1e3d3', ell(3, -74, 15, 14)); shape(c, INK, ell(9, -75, 4.5, 4.5), 0); line(c, INK, 2.5, c => { c.moveTo(-5, -78); c.lineTo(1, -72); c.moveTo(1, -78); c.lineTo(-5, -72); c.moveTo(0, -66); c.lineTo(12, -66); });
      const a = wind ? -1 : hit ? 1.6 : .7, hx = 10 + Math.sin(a) * 26, hy = -56 + Math.cos(a) * 26; limb(c, '#c98bb0', 6, 10, -56, hx, hy); shape(c, '#cfd8dc', poly(hx - 2, hy - 5, hx + 26, hy - 3, hx - 2, hy + 5), 2.5); break;
    }
    case 'needler': {
      limb(c, '#3b3355', 5, -4, -30, -12 - p.leg * 14, ground); limb(c, '#3b3355', 5, 4, -30, 12 + p.leg * 14, ground);
      for (let i = 0; i < 6; i++) { const a = -2.7 + i * .42, l = wind ? 34 : 24; for (const [col, w] of [[INK, 5], ['#e9ecef', 2.2]] as const) line(c, col, w, c => { c.moveTo(Math.cos(a) * 18, -52 + Math.sin(a) * 14); c.lineTo(Math.cos(a) * (18 + l), -52 + Math.sin(a) * (14 + l)); }); }
      shape(c, '#ff8fab', c => { c.moveTo(-20, -28); c.quadraticCurveTo(-28, -66, 0, -68); c.quadraticCurveTo(28, -66, 20, -28); c.closePath(); });
      line(c, '#c2255c', 3, c => { c.moveTo(0, -67); c.lineTo(0, -29); c.moveTo(-12, -64); c.quadraticCurveTo(-18, -44, -12, -29); c.moveTo(12, -64); c.quadraticCurveTo(18, -44, 12, -29); }); eye(c, 6, -46, 6); eye(c, 17, -46, 5); break;
    }
    case 'bolt': {
      limb(c, '#4a3d6b', 18, -14, -30, -16 - p.leg * 9, ground); limb(c, '#4a3d6b', 18, 15, -30, 17 + p.leg * 9, ground); limb(c, '#e0a72e', 18, -30, -88, -46, -56);
      shape(c, '#e0a72e', box(-40, -112, 80, 86, 14)); line(c, '#8c2f39', 6, c => { for (let i = 0; i < 4; i++) { c.moveTo(-37, -98 + i * 20); c.lineTo(37, -98 + i * 20); } });
      shape(c, '#fff4dc', ell(0, -112, 38, 12)); line(c, '#8c2f39', 3, ell(0, -112, 25, 7)); line(c, '#8c2f39', 3, ell(0, -112, 12, 3));
      eye(c, 12, -74, 8, '#c7f9cc'); eye(c, 28, -74, 7, '#c7f9cc'); line(c, INK, 4, c => { c.moveTo(8, -54); c.lineTo(32, -56); });
      const a = wind ? -2.4 : hit ? 1.2 : .5, hx = 30 + Math.sin(a) * 42, hy = -84 + Math.cos(a) * 42; limb(c, '#e0a72e', 18, 30, -84, hx, hy); shape(c, '#cfd8dc', box(hx - 17, hy - 16, 36, 32, 8)); break;
    }
  }
  c.restore();
}

function murk(c: C, t: number, s: number, atk: boolean, wind: boolean, walk: number, angry: boolean) {
  for (let i = 0; i < 6; i++) { const x = -78 + i * 30, w = Math.sin(t * 3 + i) * 14; limb(c, i % 2 ? '#1f6f78' : '#2a8c8c', 20, x * .6, -40, x, -26, x + w + walk * 8, -4); }
  limb(c, '#2a8c8c', 19, -50, -100, -100, -120 + s * 14, -92, wind ? -190 : -66 + s * 10);
  shape(c, '#17565e', poly(-56, -160, -78, -214, -34, -184, -28, -226, -2, -180), 4);
  shape(c, '#2a8c8c', c => { c.moveTo(-80, -26); c.quadraticCurveTo(-104, -170 + s * 3, -6, -186 + s * 4); c.quadraticCurveTo(100, -176, 92, -60); c.quadraticCurveTo(86, -18, 0, -14); c.quadraticCurveTo(-50, -14, -80, -26); }, 5);
  for (const [x, y, r] of [[-54, -110, 11], [-34, -140, 8], [-64, -76, 8], [-40, -60, 6]]) shape(c, '#7de2d1', ell(x, y, r, r), 0);
  const o = atk ? 26 : wind ? 14 : 5 + s * 2;
  shape(c, '#4a1530', c => { c.moveTo(-14, -76 - o); c.quadraticCurveTo(46, -92 - o, 90, -76 - o * .6); c.quadraticCurveTo(86, -34 + o, 40, -34 + o * .5); c.quadraticCurveTo(-6, -36, -14, -76 - o); }, 4);
  for (let i = 0; i < 6; i++) { shape(c, '#fff4dc', poly(-4 + i * 15, -80 - o, 8 + i * 15, -82 - o, 3 + i * 15, -62 - o * .6), 2.5); shape(c, '#fff4dc', poly(2 + i * 13, -37 + o * .4, 12 + i * 13, -38 + o * .4, 7 + i * 13, -54 + o * .3), 2.5); }
  const ec = angry ? '#ffd166' : '#fff4dc'; eye(c, 14, -132, 20, ec, 5); eye(c, 62, -130, 16, ec, 4); line(c, INK, 7, c => { c.moveTo(-8, -158); c.lineTo(32, -146); c.moveTo(82, -154); c.lineTo(50, -145); });
  // the paper lantern she lures people with
  const lx = 88 + s * 8, ly = -206 + Math.cos(t * 2) * 8; for (const [col, w] of [[INK, 9], ['#2a8c8c', 4]] as const) line(c, col, w, c => { c.moveTo(12, -184); c.quadraticCurveTo(48, -250, lx, ly - 14); });
  const g = c.createRadialGradient(lx, ly, 2, lx, ly, wind ? 64 : 38); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffd166'); g.addColorStop(1, 'rgba(255,209,102,0)'); shape(c, g, ell(lx, ly, 64, 64), 0);
  shape(c, '#ff8a5c', ell(lx, ly, 15, 18)); shape(c, '#ffe9a8', ell(lx, ly + 2, 7, 11), 0);
  limb(c, '#2a8c8c', 19, 66, -86, 118, -100, atk ? 150 : 118, atk ? -60 : wind ? -160 : -46 + s * 8);
}
function conductor(c: C, t: number, s: number, atk: boolean, wind: boolean, walk: number, angry: boolean) {
  const run = walk * 16; limb(c, '#1f2436', 20, -14, -78, -18 - run, -8); limb(c, '#1f2436', 20, 18, -78, 22 + run, -8); shape(c, '#111827', box(-38 - run, -14, 40, 15, 6)); shape(c, '#111827', box(8 + run, -14, 40, 15, 6));
  const b = wind ? -2.6 : -.5; limb(c, '#7a1f2b', 19, -36, -148, -36 + Math.sin(b) * 58, -148 + Math.cos(b) * 58);
  shape(c, '#7a1f2b', c => { c.moveTo(-42, -160); c.quadraticCurveTo(0, -176, 44, -160); c.lineTo(56, -50 + s * 2); c.lineTo(24, -62); c.lineTo(0, -46); c.lineTo(-26, -62); c.lineTo(-56, -50 - s * 2); c.closePath(); }, 5); shape(c, '#2a3352', poly(-14, -164, 24, -164, 20, -72, -10, -72));
  for (let i = 0; i < 4; i++) shape(c, '#e7b84b', ell(5, -150 + i * 20, 5, 5), 2.5);
  for (const x of [-42, 42]) { shape(c, '#e7b84b', ell(x, -160, 18, 8)); for (let i = 0; i < 4; i++) line(c, '#e7b84b', 4, c => { c.moveTo(x - 12 + i * 8, -154); c.lineTo(x - 13 + i * 8, -142); }); }
  // his head is the station clock
  shape(c, '#c99a3b', ell(6, -194, 35, 34), 5); shape(c, '#fdf6e3', ell(6, -194, 27, 26)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(c, INK, i % 3 ? 2 : 4, c => { c.moveTo(6 + Math.cos(a) * 20, -194 + Math.sin(a) * 20); c.lineTo(6 + Math.cos(a) * 24, -194 + Math.sin(a) * 24); }); }
  const h = t * (angry ? 6 : 1.4); line(c, angry ? '#c8102e' : INK, 5, c => { c.moveTo(6, -194); c.lineTo(6 + Math.cos(h) * 17, -194 + Math.sin(h) * 17); c.moveTo(6, -194); c.lineTo(6 + Math.cos(h / 6) * 11, -194 + Math.sin(h / 6) * 11); }); shape(c, '#e7b84b', ell(6, -194, 5, 5), 2);
  shape(c, '#2a3352', c => { c.moveTo(-28, -214); c.quadraticCurveTo(-34, -250, 6, -248); c.quadraticCurveTo(46, -248, 42, -214); c.closePath(); }, 5); shape(c, '#e7b84b', box(-28, -222, 70, 9)); shape(c, '#111827', c => { c.moveTo(4, -213); c.lineTo(58, -209); c.quadraticCurveTo(44, -200, 6, -206); c.closePath(); });
  const a = wind ? 2.6 : atk ? 1.4 : .5 + s * .08, hx = 38 + Math.sin(a) * 58, hy = -148 + Math.cos(a) * 58;
  c.save(); c.translate(hx, hy); c.rotate(-a + .5); shape(c, '#9aa7b3', box(-8, 0, 16, 56, 5), 4); shape(c, '#9aa7b3', poly(-20, 52, 24, 48, 28, 76, 12, 76, 8, 66, -20, 72), 4); c.restore(); limb(c, '#7a1f2b', 19, 38, -148, hx, hy); shape(c, '#fff4dc', ell(hx, hy, 12, 12));
}
function weftmother(c: C, t: number, s: number, atk: boolean, wind: boolean, angry: boolean) {
  for (let i = 0; i < 9; i++) line(c, ['#ff8fab', '#ffd166', '#7de2d1'][i % 3], 3, c => { const x = -48 + i * 12; c.moveTo(x * .6, -60); c.quadraticCurveTo(x * 1.3 + Math.sin(t * 2 + i) * 10, -28, x * 1.5 + Math.sin(t * 1.7 + i) * 14, 2); });
  // she carries her loom on her back
  shape(c, '#c9803a', box(-74, -238, 12, 190, 4), 4); shape(c, '#c9803a', box(62, -238, 12, 190, 4), 4); shape(c, '#c9803a', box(-84, -246, 168, 14, 5), 4);
  line(c, 'rgba(255,244,220,.8)', 1.6, c => { for (let i = 0; i < 13; i++) { c.moveTo(-58 + i * 9.6, -232); c.lineTo(-58 + i * 9.6 + Math.sin(t * 3 + i) * 3, -70); } });
  const arm = (sx: number, sy: number, a: number, l: number, needle: boolean) => {
    const hx = sx + Math.sin(a - .25) * l, hy = sy + Math.cos(a - .25) * l; limb(c, '#eaded0', 9, sx, sy, sx + Math.sin(a) * l * .55 + 6, sy + Math.cos(a) * l * .55, hx, hy);
    if (needle) { c.save(); c.translate(hx, hy); c.rotate(-a + .2); shape(c, '#e9ecef', poly(-4, -20, 4, -20, 1, 62, -1, 62)); c.restore(); } shape(c, '#eaded0', ell(hx, hy, 7, 7));
  };
  const up = wind ? 2.5 : atk ? 1.5 : .7; arm(-22, -150, -up - s * .08, 74, true); arm(-22, -128, -up * .6 + s * .1, 62, false);
  shape(c, '#5a2a6e', c => { c.moveTo(-30, -164); c.quadraticCurveTo(0, -178, 32, -164); c.quadraticCurveTo(26, -116, 60, -38 + s * 3); c.quadraticCurveTo(20, -22, 0, -34); c.quadraticCurveTo(-24, -22, -58, -38 - s * 3); c.quadraticCurveTo(-24, -116, -30, -164); }, 5);
  for (let i = 0; i < 4; i++) { const y = -128 + i * 26, w = 10 + i * 3; shape(c, ['#ff8fab', '#ffd166'][i % 2], poly(0, y - 12, w, y, 0, y + 12, -w, y), 2.5); }
  shape(c, '#ffd166', c => { for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI, r = i % 2 ? 40 : 28; c.lineTo(5 + Math.cos(a) * r, -204 + Math.sin(a) * r); } c.closePath(); }, 4);
  shape(c, '#eaded0', c => { c.moveTo(-18, -196); c.quadraticCurveTo(-16, -222, 6, -222); c.quadraticCurveTo(30, -220, 28, -194); c.quadraticCurveTo(20, -170, 8, -168); c.quadraticCurveTo(-12, -172, -18, -196); }, 4);
  for (const [x, y, r] of [[2, -196, 5], [18, -196, 5], [4, -208, 3], [17, -208, 3]]) shape(c, angry ? '#ff2e63' : '#5a2a6e', ell(x, y, r, r * 1.2), 0); line(c, INK, 3, c => { c.moveTo(4, -180); c.quadraticCurveTo(11, -176, 18, -181); });
  arm(24, -150, up + s * .08, 78, true); arm(24, -128, up * .6 - s * .1, 64, false);
}
/** Bosses are drawn live each frame, so they move smoothly at any size. t is in seconds. */
export function drawBoss(c: C, id: string, anim: number, t: number, angry: boolean) {
  const s = Math.sin(t * 2.6), atk = anim === A.attack, wind = anim === A.wind || anim === A.cast || anim === A.intro, walk = anim === A.walk ? Math.sin(t * 8) : 0;
  c.save(); if (anim === A.stun) c.rotate(Math.sin(t * 9) * .05);
  if (id === 'murk') murk(c, t, s, atk, wind, walk, angry); else if (id === 'conductor') conductor(c, t, s, atk, wind, walk, angry); else weftmother(c, t, s, atk, wind, angry);
  c.restore();
}
