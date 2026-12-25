import * as THREE from 'three';
import { shellMat } from './Fx';
import { HeroMesh, heroMaterial, Rig } from './Rig';
/** The asura army, drawn in batches from pre-posed frames, and the three asura kings. */
export interface FoeView { id: number; type: string; x: number; y: number; z: number; yaw: number; st: number; v: number; t: number; hot: number; grow: number }
export const FOE_FILES = ['asura', 'garutman', 'rakshasa'], BOSS_FILES: Record<string, string> = { mahisha: 'mahisha', vritra: 'vritra', naraka: 'naraka' };
const KIND: Record<string, { file: string; scale: number; fly: boolean; rate: number }> = { asura: { file: 'asura', scale: 1.04, fly: false, rate: 1.5 }, garut: { file: 'garutman', scale: 1.1, fly: true, rate: 1 }, raksha: { file: 'rakshasa', scale: 2.0, fly: false, rate: .75 } };
const RUN = 20, WIND = 8, ACT = 8, STUN = 6, ROWS = RUN + WIND + ACT + STUN, BONES = 25, MAX = 44;
const CHUNK = `attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float frame; uniform sampler2D uB; mat4 bm(float i){ int x=int(i+.5)*4,y=int(frame+.5); return mat4(texelFetch(uB,ivec2(x,y),0),texelFetch(uB,ivec2(x+1,y),0),texelFetch(uB,ivec2(x+2,y),0),texelFetch(uB,ivec2(x+3,y),0)); } mat4 bk;`;
const patch = (s: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, tex: THREE.Texture) => { s.uniforms.uB = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CHUNK).replace('void main() {', 'void main() {\nbk=bm(skinIndex.x)*skinWeight.x+bm(skinIndex.y)*skinWeight.y+bm(skinIndex.z)*skinWeight.z+bm(skinIndex.w)*skinWeight.w;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=mat3(bk)*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(bk*vec4(transformed,1.)).xyz;'); };
class Batch {
  mesh: THREE.InstancedMesh; frame: THREE.InstancedBufferAttribute; tex: THREE.DataTexture;
  constructor(h: HeroMesh, fly: boolean, shadow: boolean) {
    const rig = new Rig(h, new THREE.Color('#ff6a3a')), d = new Float32Array(BONES * 16 * ROWS); let row = 0; const put = () => { rig.root.updateMatrixWorld(true); rig.mesh.skeleton.update(); d.set(rig.mesh.skeleton.boneMatrices!.subarray(0, BONES * 16), row++ * BONES * 16); }, st = (a: string, t: number, speed: number, n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) rig.pose({ a, t, speed, fly, climb: 0, lean: 0, aim: 0, kind: 0 }, dt, 0); };
    const sp = fly ? 3 : 7, per = 2 * Math.PI / (5 + sp * .92); st('', 0, sp, 60); for (let i = 0; i < RUN; i++) { st('', 0, sp, 4, per * (fly ? 2 : 1) / RUN / 4); put(); } for (let i = 0; i < WIND; i++) { st('slam', .22 * i / WIND * .55, 0, 5); put(); } for (let i = 0; i < ACT; i++) { st('slam', (.22 + .6 * i / ACT) * .55, 0, 3); put(); } for (let i = 0; i < STUN; i++) { st('hurt', .10 + .02 * Math.sin(i), 0, 6); put(); }
    this.tex = new THREE.DataTexture(d, BONES * 4, ROWS, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; const g = h.geo.clone(); this.frame = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); this.frame.setUsage(THREE.DynamicDrawUsage); g.setAttribute('frame', this.frame);
    const m = heroMaterial(new THREE.Color('#ff7a4a'), h.tex), old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); patch(s, this.tex); }; m.customProgramCacheKey = () => 'asura'; this.mesh = new THREE.InstancedMesh(g, m, MAX); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.setColorAt(0, new THREE.Color('#fff')); this.mesh.castShadow = shadow; if (shadow) { const z = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); z.onBeforeCompile = s => patch(s, this.tex); this.mesh.customDepthMaterial = z; }
  }
}
export class FoeBatch {
  private set: Record<string, Batch> = {}; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private p = new THREE.Vector3(); private c = new THREE.Color(); private up = new THREE.Vector3(0, 1, 0); group = new THREE.Group(); private when = new Map<number, { st: number; t: number }>();
  constructor(scene: THREE.Scene, shadow: boolean, load: (f: string) => Promise<HeroMesh>) { scene.add(this.group); for (const k in KIND) void load(KIND[k].file).then(h => { const b = new Batch(h, KIND[k].fly, shadow); this.set[k] = b; this.group.add(b.mesh); }).catch(() => {}); }
  shadows(on: boolean) { for (const k in this.set) this.set[k].mesh.castShadow = on; }
  draw(list: FoeView[]) {
    if (this.when.size > 120) this.when.clear();
    for (const k in this.set) { const K = KIND[k], b = this.set[k], L = list.filter(f => f.type === k).slice(0, MAX); L.forEach((f, i) => { let w = this.when.get(f.id); if (!w || w.st !== f.st) this.when.set(f.id, (w = { st: f.st, t: f.t })); const e = f.t - w.t, fr = f.st === 1 ? RUN + Math.min(WIND - 1, Math.floor(e * 18)) : f.st === 2 ? RUN + WIND + Math.min(ACT - 1, Math.floor(e * 24)) : f.st === 3 ? RUN + WIND + ACT + Math.floor(e * 12) % STUN : Math.floor(f.t * RUN * K.rate) % RUN; b.frame.setX(i, fr); const s = K.scale * f.grow; this.m.compose(this.p.set(f.x, f.y, f.z), this.q.setFromAxisAngle(this.up, f.yaw), this.s.set(s, s, s)); b.mesh.setMatrixAt(i, this.m); b.mesh.setColorAt(i, f.hot > 0 ? this.c.setRGB(2.2, 1.9, 1.7) : f.st === 1 ? this.c.setRGB(1.8, .95, .8) : this.c.setRGB(1, 1, 1)); }); b.mesh.count = L.length; b.mesh.instanceMatrix.needsUpdate = b.frame.needsUpdate = true; if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true; }
  }
}

export interface BossPose { t: number; a: number; hot: number; angry: number; shield: number; speed: number }
const SIZE: Record<string, { s: number; y: number; fly: boolean; rim: string }> = { mahisha: { s: 4.5, y: -4.2, fly: false, rim: '#ff5a2a' }, vritra: { s: 3.5, y: -3.9, fly: true, rim: '#7dffb0' }, naraka: { s: 4.1, y: -4.3, fly: false, rim: '#ff4a6a' } };
export class BossView {
  root = new THREE.Group(); private rig: Rig | null = null; private shell: THREE.Mesh; private inv: THREE.Mesh; private a = 0; private at = 0; private spin = 0;
  constructor(public id: string, load: (f: string) => Promise<HeroMesh>) { const z = SIZE[id]; void load(BOSS_FILES[id]).then(h => { const r = new Rig(h, new THREE.Color(z.rim)); r.root.scale.setScalar(z.s); r.root.position.y = z.y; r.mesh.frustumCulled = false; this.rig = r; this.root.add(r.root); }).catch(() => {}); this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(5.6, 2), shellMat('#ffd27a')); this.inv = new THREE.Mesh(new THREE.SphereGeometry(5.6, 24, 16), shellMat('#ff5a4d', .7)); this.root.add(this.shell, this.inv); }
  pose(p: BossPose, dt: number) {
    if (p.a !== this.a) { this.a = p.a; this.at = p.t; } const e = p.t - this.at, z = SIZE[this.id]; this.shell.visible = p.shield > 0; this.inv.visible = p.a === 5 || p.a === 4; this.shell.rotation.y += dt; if (p.shield > 0) this.shell.scale.setScalar(.92 + .08 * p.shield / 100); this.root.rotation.z = p.a === 3 ? Math.sin(p.t * 9) * .06 : 0; const r = this.rig; if (!r) return;
    const mv = p.a === 1 ? (e < .75 ? 'slam' : 'ult') : p.a === 2 ? 'push' : p.a === 3 ? 'hurt' : p.a === 4 ? 'cheer' : p.a === 5 ? 'grow' : '', t = p.a === 1 ? (e < .75 ? e * .72 : (e - .75) * .9) : p.a === 2 ? .2 : p.a === 3 ? .12 : e; r.pose({ a: mv, t, speed: z.fly ? 2 : Math.min(3.4, p.speed * .7), fly: z.fly, climb: 0, lean: 0, aim: 0, kind: this.id === 'vritra' ? 5 : 0 }, dt * .7, this.root.rotation.y); const u = r.mat.userData.u; u.uFlash.value = p.hot > 0 ? .16 : p.angry * .02; u.uGlow.value = 1.2 + p.angry * .8 + (p.a === 1 ? 1.5 : 0); u.uAura.value = p.angry * .25; r.root.position.y = z.y + (z.fly || this.id === 'naraka' ? Math.sin(p.t * 1.6) * .3 : 0); this.spin += dt;
  }
  dispose() { this.rig?.mat.dispose(); this.shell.geometry.dispose(); this.inv.geometry.dispose(); }
}
