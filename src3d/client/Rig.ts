import * as THREE from 'three';
/** Loads our compact hero meshes and poses them. All motion is calculated here; there are no animation files. */
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'uarmL', 'farmL', 'handL', 'thighL', 'shinL', 'footL', 'clavR', 'uarmR', 'farmR', 'handR', 'thighR', 'shinR', 'footR', 'cape1', 'cape2', 'cape3', 'tail', 'xarmL', 'xarmR'] as const;
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 0, 9, 10, 2, 12, 13, 14, 0, 16, 17, 2, 19, 20, 4, 2, 2];
type Bone = typeof BN[number];
export interface HeroMesh { geo: THREE.BufferGeometry; joints: THREE.Vector3[]; wings: boolean; height: number; tex: THREE.Texture }

export function parseHero(buf: ArrayBuffer, tex: THREE.Texture): HeroMesh {
  const [, nv, ni, wings] = new Uint32Array(buf, 0, 4), J = new Float32Array(buf, 16, BN.length * 3); let o = 16 + BN.length * 12;
  const geo = new THREE.BufferGeometry(), take = <T>(C: new (b: ArrayBuffer, o: number, n: number) => T, n: number, bytes: number) => { const a = new C(buf, o, n); o += bytes; return a; };
  const p16 = take(Int16Array, nv * 4, nv * 8), pos = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p16[i * 4 + k] / 8000;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, nv * 4, nv * 4), 4, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, nv * 2, nv * 4), 2, true)); geo.setAttribute('mat', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4, true));
  const wide = buf.byteLength - o >= ni * 4; geo.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(buf.slice(o, o + ni * 4)) : new Uint16Array(buf.slice(o, o + ni * 2)), 1)); geo.computeBoundingBox();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.6); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = true; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true;
  return { geo, tex, joints: BN.map((_, i) => new THREE.Vector3(J[i * 3], J[i * 3 + 1], J[i * 3 + 2])), wings: wings > 0, height: geo.boundingBox!.max.y };
}
/** The painted picture, plus shine, metal and glow stored in the mesh, and a soft rim of divine light. */
export function heroMaterial(rim: THREE.Color, tex: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 1, side: THREE.DoubleSide }), u = { uRim: { value: rim }, uFlash: { value: 0 }, uGlow: { value: 1 }, uAura: { value: 0 } }; m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat; uniform vec3 uRim; uniform float uFlash; uniform float uGlow; uniform float uAura;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.x, .12, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y * .55;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fr = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.); totalEmissiveRadiance += diffuseColor.rgb * (.10 + vMat.z * 1.5 * uGlow) + uRim * fr * (.20 + uAura) + vec3(1.,.9,.8) * uFlash;');
  };
  return m;
}

export interface MotionState { a: string; t: number; speed: number; fly: boolean; climb: number; lean: number; aim: number; kind: number }
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), EL = new THREE.Vector3(-.707, -.707, 0), ER = new THREE.Vector3(-.707, .707, 0);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t: number) => t * t * (3 - 2 * t), arc = (t: number, a: number, b: number, c: number) => t < a ? ease(t / a) : t < b ? 1 : 1 - ease(clamp((t - b) / (c - b)));
/** Seconds each one-shot move lasts. */
export const MOVE_LEN: Record<string, number> = { hit1: .36, hit2: .36, hit3: .52, slam: .55, dodge: .48, hurt: .32, push: .5, raise: .6, spin: .6, stomp: .6, throw: .42, hold: 1.2, ult: 1.1, land: .25, shoot: .38, pray: 1.1, grow: 1.3, aim: 1, tandav: 1 };

/** How each figure stands: 0 mace, axe or sword at the side, 1 staff upright, 2 bow in the left hand. */
export const STANCE = [0, 0, 2, 0, 2, 1, 0, 1, 1, 0];

export class Rig {
  root = new THREE.Group(); mesh: THREE.SkinnedMesh; mat: THREE.MeshStandardMaterial; private b = {} as Record<Bone, THREE.Bone>; private hip: THREE.Vector3; private tgt: Record<string, THREE.Quaternion> = {}; private y = 0; private roll = 0; private phase = Math.random() * 6; private sway = 0; private lastYaw = 0; wings: boolean;
  constructor(h: HeroMesh, rim: THREE.Color) {
    this.wings = h.wings; const bones = BN.map((n, i) => { const b = new THREE.Bone(); b.name = n; const p = PAR[i]; b.position.copy(h.joints[i]); if (p >= 0) b.position.sub(h.joints[p]); this.b[n] = b; this.tgt[n] = new THREE.Quaternion(); return b; }); BN.forEach((_, i) => { if (PAR[i] >= 0) bones[PAR[i]].add(bones[i]); });
    this.hip = h.joints[0].clone(); this.mat = heroMaterial(rim, h.tex); this.mesh = new THREE.SkinnedMesh(h.geo, this.mat); this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = true; this.mesh.frustumCulled = true; this.root.add(this.mesh);
  }
  hand(side: 'L' | 'R', out: THREE.Vector3) { return this.b['hand' + side as Bone].getWorldPosition(out); }
  private set(n: Bone, x = 0, y = 0, z = 0) { const q = this.tgt[n]; q.setFromAxisAngle(Y, y); q1.setFromAxisAngle(X, x); q.multiply(q1); q1.setFromAxisAngle(Z, z); q.multiply(q1); }
  /** fwd: swing forward; out: lift sideways; bend: elbow */
  private arm(s: 1 | -1, fwd: number, out: number, bend: number, twist = 0) { const S = s > 0 ? 'L' : 'R', q = this.tgt['uarm' + S]; q.setFromAxisAngle(Y, twist * s); q1.setFromAxisAngle(X, -fwd); q.multiply(q1); q1.setFromAxisAngle(Z, s * (out - .72)); q.multiply(q1); this.tgt['farm' + S].setFromAxisAngle(s > 0 ? EL : ER, bend); this.tgt['hand' + S].identity(); this.tgt['clav' + S].setFromAxisAngle(Z, s * clamp((out - .8) * .35, 0, .5)); }
  private leg(s: 1 | -1, fwd: number, bend: number, out = .06, foot = 0) { const S = s > 0 ? 'L' : 'R', q = this.tgt['thigh' + S]; q.setFromAxisAngle(X, -fwd); q1.setFromAxisAngle(Z, s * out); q.premultiply(q1); this.tgt['shin' + S].setFromAxisAngle(X, bend); this.tgt['foot' + S].setFromAxisAngle(X, foot); }

  /** cross-legged, as in meditation */
  private sit() { for (const s of [1, -1] as const) { const S = s > 0 ? 'L' : 'R', q = this.tgt['thigh' + S]; q.setFromAxisAngle(Y, s * .95); q1.setFromAxisAngle(X, -1.42); q.multiply(q1); this.tgt['shin' + S].setFromAxisAngle(Z, -s * 2.15); this.tgt['foot' + S].setFromAxisAngle(X, .5); } }

  pose(m: MotionState, dt: number, yaw: number) {
    const v = m.speed, run = clamp(v / 7), T = this.phase += dt * (v > .5 ? 5 + v * .92 : 1.9), s = Math.sin(T), c = Math.cos(T), L = MOVE_LEN[m.a] ?? 1, t = clamp(m.t / L); let y = 0, roll = 0, k = 16;
    // ---- the base layer: stand, run, fall, fly ----
    if (m.fly) {
      const f = clamp(v / 16), h = Math.sin(this.phase * .8) * .05; this.set('hips', f * 1.12 - m.climb * .35, 0, -m.lean * .5); this.set('spine', -f * .12); this.set('chest', -f * .16); this.set('neck', -f * .32); this.set('head', -f * .34); y = h;
      this.arm(1, f > .55 ? -.45 : .25, f > .55 ? .34 : .75, .35); this.arm(-1, f > .55 ? 2.75 : .1, f > .55 ? .12 : .7, f > .55 ? .1 : .45); this.leg(1, .12 + h, .25 + .4 * (1 - f), .08, .7); this.leg(-1, -.05 - h + (1 - f) * .55, .2 + (1 - f) * .9, .08, .7); k = 9;
    } else if (m.a === 'air') { const up = m.climb > 0; this.set('hips', up ? -.05 : .12); this.set('spine', .08); this.set('chest', .05); this.set('neck'); this.set('head', up ? -.15 : .2); this.arm(1, up ? 1.5 : .5, up ? .5 : 1.35, .6); this.arm(-1, up ? -.6 : .3, up ? .4 : 1.35, .6); this.leg(1, up ? 1.15 : .5, up ? 1.5 : .7); this.leg(-1, up ? -.2 : .1, up ? .5 : .5); k = 14; }
    else if (v > .5) {
      const g = .45 + run * .62, kn = .55 + run * 1.15; this.set('hips', .06 + run * .16, s * .16 * run, -m.lean * .3); this.set('spine', .05 + run * .06, -s * .14); this.set('chest', .03, -s * .22 * run); this.set('neck', -run * .1, s * .1); this.set('head', -run * .12, s * .1); y = -.035 - run * .03 + Math.abs(c) * (.04 + run * .075);
      const step = (ss: 1 | -1) => { const p = s * ss, l = c * ss; this.leg(ss, p * g + .12, .12 + Math.max(0, l) * kn + Math.max(0, -p) * .35 * run, .03, clamp(-p * .45, -.35, .45)); this.arm(ss, -p * (.5 + run * .55) + .06, .14, .45 + run * .95 + Math.max(0, -p) * .2); }; step(1); step(-1); k = 26;
    } else { const b = Math.sin(this.phase), st = STANCE[m.kind] ?? 0; this.set('hips', 0, .14); this.set('spine', .01 + b * .012, -.04); this.set('chest', -.02 + b * .02, -.05); this.set('neck', 0, -.03); this.set('head', -.01 - b * .012, -.03); y = -.018 + b * .005; this.leg(1, .16, .12, .13, .02); this.leg(-1, -.10, .10, .15, .0); k = 10;
      if (st === 2) { this.arm(1, .16, .34 + b * .02, .95); this.arm(-1, .02, .30, .42); } else if (st === 1) { this.arm(1, .02, .36 + b * .02, .45); this.arm(-1, .12, .42, 1.42); } else { this.arm(1, .02, .38 + b * .02, .42); this.arm(-1, .05, .42, .34); } }
    // ---- one-shot moves on top ----
    const A = m.aim;
    switch (m.a) {
      case 'hit1': case 'hit2': { const back = m.a === 'hit2', w = t < .2 ? ease(t / .2) : 1 - ease(clamp((t - .2) / .22)), e = arc(t, .42, .62, 1), d = back ? -1 : 1; this.set('hips', .05 * e, .14 + d * (e * .35 - w * .3)); this.set('spine', .08 + .1 * e, d * (e * .35 - w * .35)); this.set('chest', .05 - A * .3, d * (e * .5 - w * .5)); this.set('head', 0, -d * (e - w) * .6); this.arm(-1, back ? 1.1 + .4 * e : 1.9 * w + 1.15 * e + .2, back ? .1 * w + 1.35 * e : 1.1 * w + .1, back ? 1.2 * w + .1 : .9 * w + .12, back ? .5 * w : -.4 * e); this.arm(1, .3, .7, .9); if (v < 1) { this.leg(1, .55 * e + .15, .55, .10); this.leg(-1, -.45 * e - .05, .3, .14); } y = -.09 * e; k = 34; break; }
      case 'hit3': { const w = 1 - ease(clamp((t - .28) / .18)); this.set('hips', -.12 * w + .3 * (1 - w), .1); this.set('spine', -.3 * w + .35 * (1 - w)); this.set('chest', -.28 * w + .28 * (1 - w)); this.arm(-1, 2.95 * w + .75 * (1 - w), .12, .55 * w + .12); this.arm(1, 1.6 * w + .5, .4, .8); this.leg(1, .75, 1.0, .1); this.leg(-1, -.35, .55, .14); y = w > .5 ? .14 : -.20; k = 32; break; }
      case 'shoot': case 'aim': { const e = m.a === 'aim' ? Math.min(1, m.t * 6) : t < .3 ? 1 : 1 - ease(clamp((t - .75) / .25)); const bow = STANCE[m.kind] === 2; if (bow) { this.set('hips', .02, -.55 * e); this.set('spine', .02, -.35 * e); this.set('chest', -A * .5, -.45 * e); this.set('neck', 0, .55 * e); this.set('head', -A * .3, .7 * e); this.arm(1, 1.52 + A, .10, .04, .5); this.arm(-1, 1.35 + A, .55, 2.25 - (t > .28 && m.a === 'shoot' ? .5 : 0), -.35); } else { this.set('spine', .08); this.set('chest', .05 - A * .5, -.15); this.set('head', -A * .3); this.arm(-1, 1.5 + A, .12, .1); this.arm(1, 1.2 + A, .5, .5); } if (!m.fly && v < 1) { this.leg(1, .5, .45, .12); this.leg(-1, -.45, .3, .16); y = -.10; } k = 30; break; }
      case 'pray': { this.set('hips', 0, 0); this.set('spine', .03); this.set('chest', .02); this.set('head', .18); this.arm(1, .95, -.12, 1.75, -.75); this.arm(-1, .95, -.12, 1.75, -.75); this.sit(); y = -.36 + Math.sin(this.phase * 1.2) * .03; k = 12; break; }
      case 'grow': { const e = arc(t, .25, .82, 1); this.set('spine', .2 * (1 - e) - .18 * e); this.set('chest', .2 * (1 - e) - .25 * e); this.set('head', -.3 * e); this.arm(-1, .4 + 1.0 * e, 1.9 * e + .1, .9 * (1 - e) + .08); this.arm(1, .3, 1.35 * e + .2, .9 * (1 - e) + .2); this.leg(1, .35, .45, .3); this.leg(-1, -.2, .4, .3); y = -.12 + .18 * e; k = 14; break; }
      case 'tandav': { const s2 = Math.sin(m.t * 9), c2 = Math.cos(m.t * 9); this.set('hips', 0, m.t * 9); this.set('spine', .05, .2 * s2); this.set('chest', 0, .2 * c2); this.arm(1, .6 + .5 * s2, 1.5 + .4 * c2, .7); this.arm(-1, .5 - .4 * s2, 1.6 - .4 * c2, .4); this.leg(1, 1.35, 1.6, .55); this.leg(-1, 0, .35, .12); y = .06 + .08 * Math.abs(s2); k = 40; break; }
      case 'slam': { const w = 1 - ease(clamp((t - .25) / .2)); this.set('hips', .1 + .45 * (1 - w)); this.set('spine', -.35 * w + .4 * (1 - w)); this.set('chest', -.3 * w + .3 * (1 - w)); this.arm(1, 2.9 * w + .9 * (1 - w), .15, .5 * w + .15); this.arm(-1, 2.9 * w + .9 * (1 - w), .15, .5 * w + .15); this.leg(1, .9, 1.5); this.leg(-1, .4, 1.4); y = w > .5 ? 0 : -.35; k = 30; break; }
      case 'dodge': { const e = ease(t); this.set('spine', .7); this.set('chest', .5); this.set('head', .5); this.arm(1, 1.2, .1, 2); this.arm(-1, 1.2, .1, 2); this.leg(1, 1.7, 2.1); this.leg(-1, 1.5, 2.1); roll = e * 6.28; y = -.42 * Math.sin(Math.PI * clamp(t * 1.1)); k = 30; break; }
      case 'hurt': { const e = arc(t, .15, .35, 1); this.set('spine', -.35 * e, .2 * e); this.set('chest', -.3 * e); this.set('head', -.4 * e); this.arm(1, .7 * e, .8 * e + .2, .9); this.arm(-1, .6 * e, .9 * e + .2, .8); k = 34; break; }
      case 'push': { const e = arc(t, .2, .75, 1); this.set('spine', .12 * e, 0); this.set('chest', .1 * e - A * .5); this.set('head', 0); this.arm(1, 1.5 * e + A, .12, 1.4 * (1 - e) + .1, -.1); this.arm(-1, 1.5 * e + A, .12, 1.4 * (1 - e) + .1, -.1); this.leg(1, .6 * e, .5, .08); this.leg(-1, -.5 * e, .3, .1); y = -.1 * e; k = 26; break; }
      case 'hold': { this.set('spine', .1, -.25); this.set('chest', .05 - A * .5, -.3); this.set('head', 0, .45); this.arm(-1, 1.55 + A, .1, .08); this.arm(1, 1.2 + A, .1, .75, -.5); if (!m.fly) { this.leg(1, .55, .5, .1); this.leg(-1, -.5, .3, .12); y = -.1; } k = 24; break; }
      case 'throw': { const w = 1 - ease(clamp((t - .2) / .2)); this.set('spine', .1, .5 * w - .35 * (1 - w)); this.set('chest', .05 - A * .4, .5 * w - .5 * (1 - w)); this.arm(-1, w * -.3 + (1 - w) * 1.7 + A, .9 * w + .2, 1.6 * w + .1); this.arm(1, .9 * w, .4, .8); k = 32; break; }
      case 'raise': { const e = arc(t, .25, .7, 1); this.set('spine', -.15 * e); this.set('chest', -.2 * e); this.set('head', -.35 * e); this.arm(1, .5, 1.95 * e + .3, .35); this.arm(-1, .5, 1.95 * e + .3, .35); this.leg(1, .2, .25, .14); this.leg(-1, -.15, .2, .14); y = .05 * e; k = 22; break; }
      case 'spin': { const e = ease(t), h = arc(t, .2, .7, 1); this.set('hips', 0, e * 12.56); this.set('spine', .1); this.arm(1, .1, 1.45 * h + .2, .1); this.arm(-1, .1, 1.45 * h + .2, .1); this.leg(1, .25, .5, .1); this.leg(-1, -.1, .4, .1); y = .1 * h; k = 60; break; }
      case 'stomp': { const e = t < .4 ? ease(t / .4) : 1 - ease(clamp((t - .4) / .12)); this.leg(-1, 1.6 * e, 1.7 * e + .2, .1); this.leg(1, .05, .2 + .3 * (1 - e), .1); this.set('spine', -.12 * e + .3 * (1 - e)); this.arm(1, .4, 1.2 * e + .4, .7); this.arm(-1, .4, 1.2 * e + .4, .7); y = -.16 * (1 - e); k = 30; break; }
      case 'ult': { const e = arc(t, .3, .72, 1); this.set('spine', .3 * (1 - e) - .3 * e); this.set('chest', .3 * (1 - e) - .35 * e); this.set('head', .3 * (1 - e) - .3 * e); this.arm(1, .9 * (1 - e) + .2, 1.75 * e + .1, 1.7 * (1 - e) + .1); this.arm(-1, .9 * (1 - e) + .2, 1.75 * e + .1, 1.7 * (1 - e) + .1); this.leg(1, .3 + .5 * (1 - e), .5 + .6 * (1 - e), .16); this.leg(-1, -.2, .5, .16); y = -.25 * (1 - e) + .2 * e; k = 18; break; }
case 'ko': this.set('hips', .1); this.set('spine', .22); this.set('chest', .2); this.set('head', .45); this.arm(1, .5, .25, .7); this.arm(-1, .5, .25, .7); this.sit(); y = -this.hip.y + .22; k = 7; break;
      case 'revive': this.set('hips', .15); this.set('spine', .5); this.set('chest', .35); this.set('head', .2); this.arm(1, 1.0, .1, .5); this.arm(-1, .9 + Math.sin(this.phase * 5) * .15, .1, .6); this.leg(1, 1.5, 1.75, .1); this.leg(-1, .1, 1.7, .1); y = -.42; k = 12; break;
      case 'cheer': { const b = Math.abs(Math.sin(this.phase * 2.2)); this.arm(1, .3, 2.2 + b * .2, .4); this.arm(-1, .3, 2.2 + b * .2, .4); this.set('chest', -.2); this.set('head', -.25); y = b * .16; k = 18; break; }
    }
    // ---- cape, wings and hair follow the motion ----
    const turn = clamp((yaw - this.lastYaw + 9.42) % 6.283 - 3.1416, -.2, .2); this.lastYaw = yaw; this.sway += (turn * 5 - this.sway) * Math.min(1, dt * 6); const wv = Math.sin(this.phase * 1.3), drag = m.fly ? .15 : clamp(v / 9) * .85;
    if (this.wings) { const f = m.fly ? Math.sin(this.phase * 4) * .55 : wv * .08 - .1 + (m.a === 'air' ? Math.sin(this.phase * 9) * .4 : 0); this.set('cape1', 0, .35 - f); this.set('cape2', 0, 0); this.tgt.cape2.setFromAxisAngle(Y, -(.35 - f)); }
    else { this.set('cape1', drag * .6 + wv * .03, this.sway * .5, 0); this.set('cape2', drag * .45 + wv * .08, this.sway * .5); this.set('cape3', drag * .3 + Math.sin(this.phase * 1.3 - 1) * .12); }
    { const f = m.a.startsWith('hit') ? .25 : 0, b2 = Math.sin(this.phase * 1.1) * .05; this.set('xarmL', f * Math.sin(t * 6), b2, b2); this.set('xarmR', f * Math.sin(t * 6 + 1), -b2, -b2); }
    this.set('tail', drag * .8 + wv * .05 + (m.fly ? .2 : 0), this.sway * .7, 0);
    const a = 1 - Math.exp(-k * dt); for (const n of BN) this.b[n].quaternion.slerp(this.tgt[n], n === 'hips' && (m.a === 'tandav' || m.a === 'spin') ? 1 : a);
    if (this.wings) { /* each wing hinges at the spine */ const p = this.b.cape2; if (p.parent !== this.b.cape1.parent) { const w = this.b.cape1.position.clone(); this.b.cape1.parent!.add(p); p.position.copy(w); } }
    this.y += (y - this.y) * a; this.roll = m.a === 'dodge' ? roll : 0; this.b.hips.position.set(this.hip.x, this.hip.y + this.y, this.hip.z); this.mesh.rotation.x = this.roll; this.mesh.position.set(0, this.roll ? .9 - .9 * Math.cos(this.roll) : 0, this.roll ? -.9 * Math.sin(this.roll) : 0);
  }
}
