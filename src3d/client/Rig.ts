import * as THREE from 'three';
/** Loads our compact hero meshes and poses them. All motion is calculated here; there are no animation files. */
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'uarmL', 'farmL', 'handL', 'thighL', 'shinL', 'footL', 'clavR', 'uarmR', 'farmR', 'handR', 'thighR', 'shinR', 'footR', 'cape1', 'cape2', 'cape3', 'tail'] as const;
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 0, 9, 10, 2, 12, 13, 14, 0, 16, 17, 2, 19, 20, 4];
type Bone = typeof BN[number];
export interface HeroMesh { geo: THREE.BufferGeometry; joints: THREE.Vector3[]; wings: boolean; height: number }

export function parseHero(buf: ArrayBuffer): HeroMesh {
  const [, nv, ni, wings] = new Uint32Array(buf, 0, 4), J = new Float32Array(buf, 16, 69); let o = 16 + 276;
  const geo = new THREE.BufferGeometry(), take = <T>(C: new (b: ArrayBuffer, o: number, n: number) => T, n: number, bytes: number) => { const a = new C(buf, o, n); o += bytes; return a; };
  const p16 = take(Int16Array, nv * 4, nv * 8), pos = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p16[i * 4 + k] / 8000;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, nv * 4, nv * 4), 4, true));
  geo.setAttribute('color', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4, true)); geo.setAttribute('mat', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, nv * 4, nv * 4), 4, true));
  const wide = buf.byteLength - o >= ni * 4; geo.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(buf.slice(o, o + ni * 4)) : new Uint16Array(buf.slice(o, o + ni * 2)), 1)); geo.computeBoundingBox();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.6);
  return { geo, joints: BN.map((_, i) => new THREE.Vector3(J[i * 3], J[i * 3 + 1], J[i * 3 + 2])), wings: wings > 0, height: geo.boundingBox!.max.y };
}
/** One material for every hero: colour, roughness, metal and glow come from the mesh, with a soft rim of light. */
export function heroMaterial(rim: THREE.Color) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide }), u = { uRim: { value: rim }, uFlash: { value: 0 }, uGlow: { value: 1 } }; m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat; uniform vec3 uRim; uniform float uFlash; uniform float uGlow;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= pow(vColor.rgb, vec3(2.2));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vMat.x, .08);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y * .8;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fr = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.); totalEmissiveRadiance += diffuseColor.rgb * vMat.z * 1.9 * uGlow + uRim * fr * .28 + vec3(1.,.9,.8) * uFlash;');
  };
  return m;
}

export interface MotionState { a: string; t: number; speed: number; fly: boolean; climb: number; lean: number; aim: number; kind: number }
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), EL = new THREE.Vector3(-.707, -.707, 0), ER = new THREE.Vector3(-.707, .707, 0);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t: number) => t * t * (3 - 2 * t), arc = (t: number, a: number, b: number, c: number) => t < a ? ease(t / a) : t < b ? 1 : 1 - ease(clamp((t - b) / (c - b)));
/** Seconds each one-shot move lasts. */
export const MOVE_LEN: Record<string, number> = { hit1: .36, hit2: .36, hit3: .52, slam: .55, dodge: .48, hurt: .32, push: .5, raise: .6, spin: .6, stomp: .6, throw: .42, hold: 1.2, ult: 1.1, land: .25 };

export class Rig {
  root = new THREE.Group(); mesh: THREE.SkinnedMesh; mat: THREE.MeshStandardMaterial; private b = {} as Record<Bone, THREE.Bone>; private hip: THREE.Vector3; private tgt: Record<string, THREE.Quaternion> = {}; private y = 0; private roll = 0; private phase = Math.random() * 6; private sway = 0; private lastYaw = 0; wings: boolean;
  constructor(h: HeroMesh, rim: THREE.Color) {
    this.wings = h.wings; const bones = BN.map((n, i) => { const b = new THREE.Bone(); b.name = n; const p = PAR[i]; b.position.copy(h.joints[i]); if (p >= 0) b.position.sub(h.joints[p]); this.b[n] = b; this.tgt[n] = new THREE.Quaternion(); return b; }); BN.forEach((_, i) => { if (PAR[i] >= 0) bones[PAR[i]].add(bones[i]); });
    this.hip = h.joints[0].clone(); this.mat = heroMaterial(rim); this.mesh = new THREE.SkinnedMesh(h.geo, this.mat); this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = true; this.mesh.frustumCulled = true; this.root.add(this.mesh);
  }
  hand(side: 'L' | 'R', out: THREE.Vector3) { return this.b['hand' + side as Bone].getWorldPosition(out); }
  private set(n: Bone, x = 0, y = 0, z = 0) { const q = this.tgt[n]; q.setFromAxisAngle(Y, y); q1.setFromAxisAngle(X, x); q.multiply(q1); q1.setFromAxisAngle(Z, z); q.multiply(q1); }
  /** fwd: swing forward; out: lift sideways; bend: elbow */
  private arm(s: 1 | -1, fwd: number, out: number, bend: number, twist = 0) { const S = s > 0 ? 'L' : 'R', q = this.tgt['uarm' + S]; q.setFromAxisAngle(Y, twist * s); q1.setFromAxisAngle(X, -fwd); q.multiply(q1); q1.setFromAxisAngle(Z, s * (out - .72)); q.multiply(q1); this.tgt['farm' + S].setFromAxisAngle(s > 0 ? EL : ER, bend); this.tgt['hand' + S].identity(); this.tgt['clav' + S].setFromAxisAngle(Z, s * clamp((out - .8) * .35, 0, .5)); }
  private leg(s: 1 | -1, fwd: number, bend: number, out = .06, foot = 0) { const S = s > 0 ? 'L' : 'R', q = this.tgt['thigh' + S]; q.setFromAxisAngle(X, -fwd); q1.setFromAxisAngle(Z, s * out); q.premultiply(q1); this.tgt['shin' + S].setFromAxisAngle(X, bend); this.tgt['foot' + S].setFromAxisAngle(X, foot); }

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
    } else { const b = Math.sin(this.phase); this.set('hips', 0, .32); this.set('spine', .05 + b * .012, -.08); this.set('chest', .04 + b * .02, -.1); this.set('neck', 0, -.06); this.set('head', -.03 - b * .012, -.08); y = -.045 + b * .006; this.arm(1, .55 + b * .03, .30, 1.35); this.arm(-1, .18 - b * .03, .38, 1.0); this.leg(1, .42, .36, .10, -.05); this.leg(-1, -.18, .32, .14, -.1); k = 10; }
    // ---- one-shot moves on top ----
    const A = m.aim;
    switch (m.a) {
      case 'hit1': case 'hit2': { const d: 1 | -1 = m.a === 'hit1' ? -1 : 1, e = arc(t, .28, .5, 1), w = t < .16 ? t / .16 : 1 - ease(clamp((t - .16) / .14)); this.set('spine', .1, d * (e * .35 - w * .25)); this.set('chest', .08 - A * .4, d * (e * .6 - w * .45)); this.set('head', 0, -d * e * .5); this.arm(d, 1.5 * e + A * e - .5 * w + .3, .12 + w * .5, 1.7 * (1 - e) + .08); this.arm(-d as 1 | -1, .5 - e * .4, .3, 1.8); if (v < 1) { this.leg(-d as 1 | -1, .6 * e + .1, .5, .08); this.leg(d, -.45 * e, .25, .1); } y = -.06 * e; k = 34; break; }
      case 'hit3': { const e = ease(clamp((t - .12) / .45)), h = arc(t, .3, .55, 1); roll = 0; this.set('hips', -.1 * h, -e * 6.28); this.set('spine', -.22 * h); this.set('chest', -.1 * h); this.leg(-1, 1.75 * h, .15 + .8 * (1 - h), .25 * h, -.3); this.leg(1, -.15, .3, .05); this.arm(1, .3, .9 * h + .2, .7); this.arm(-1, -.2, 1.2 * h + .2, .5); y = .16 * h; k = 40; break; }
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
      case 'ko': this.set('hips', -1.5); this.set('spine', .1); this.set('chest', .08, .1); this.set('head', .1, .5); this.arm(1, .2, 1.1, .5); this.arm(-1, .1, .8, .9); this.leg(1, .1, .35, .2); this.leg(-1, .5, 1.1, .15); y = -this.hip.y + .16; k = 9; break;
      case 'revive': this.set('hips', .15); this.set('spine', .5); this.set('chest', .35); this.set('head', .2); this.arm(1, 1.0, .1, .5); this.arm(-1, .9 + Math.sin(this.phase * 5) * .15, .1, .6); this.leg(1, 1.5, 1.75, .1); this.leg(-1, .1, 1.7, .1); y = -.42; k = 12; break;
      case 'cheer': { const b = Math.abs(Math.sin(this.phase * 2.2)); this.arm(1, .3, 2.2 + b * .2, .4); this.arm(-1, .3, 2.2 + b * .2, .4); this.set('chest', -.2); this.set('head', -.25); y = b * .16; k = 18; break; }
    }
    // ---- cape, wings and hair follow the motion ----
    const turn = clamp((yaw - this.lastYaw + 9.42) % 6.283 - 3.1416, -.2, .2); this.lastYaw = yaw; this.sway += (turn * 5 - this.sway) * Math.min(1, dt * 6); const wv = Math.sin(this.phase * 1.3), drag = m.fly ? .15 : clamp(v / 9) * .85;
    if (this.wings) { const f = m.fly ? Math.sin(this.phase * 4) * .55 : wv * .08 - .1 + (m.a === 'air' ? Math.sin(this.phase * 9) * .4 : 0); this.set('cape1', 0, .35 - f); this.set('cape2', 0, 0); this.tgt.cape2.setFromAxisAngle(Y, -(.35 - f)); }
    else { this.set('cape1', drag * .6 + wv * .03, this.sway * .5, 0); this.set('cape2', drag * .45 + wv * .08, this.sway * .5); this.set('cape3', drag * .3 + Math.sin(this.phase * 1.3 - 1) * .12); }
    this.set('tail', drag * .8 + wv * .05 + (m.fly ? .2 : 0), this.sway * .7, 0);
    const a = 1 - Math.exp(-k * dt); for (const n of BN) this.b[n].quaternion.slerp(this.tgt[n], n === 'hips' && (m.a === 'hit3' || m.a === 'spin') ? 1 : a);
    if (this.wings) { /* each wing hinges at the spine */ const p = this.b.cape2; if (p.parent !== this.b.cape1.parent) { const w = this.b.cape1.position.clone(); this.b.cape1.parent!.add(p); p.position.copy(w); } }
    this.y += (y - this.y) * a; this.roll = m.a === 'dodge' ? roll : 0; this.b.hips.position.set(this.hip.x, this.hip.y + this.y, this.hip.z); this.mesh.rotation.x = this.roll; this.mesh.position.set(0, this.roll ? .9 - .9 * Math.cos(this.roll) : 0, this.roll ? -.9 * Math.sin(this.roll) : 0);
  }
}
