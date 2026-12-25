import * as THREE from 'three';
import { LAND_Y, nearWater } from './FlightLand';
import type { Fx } from './Fx';
import { flare, Ribbon, spiral } from './Might';
import { clamp, col, mesh, NOISE, TAU } from './Powers';
import type { Rig } from './Rig';
import { time } from './Vfx';
import type { Boxes } from '../shared/world';
import type { Look } from '../shared/data';
/** Flying: every god crosses the sky in their own way. */
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
interface Style { hand: [string, string]; back: [string, string]; look: Look; bits: string; /** sparks rise or fall */ g: number; bolt?: boolean; petal?: boolean; fire?: boolean; ring: string }
const STYLE: Record<string, Style> = {
  hanuman: { hand: ['#ff9a1a', '#fff0b0'], back: ['#ff5a1a', '#ffd23a'], look: 'gold', bits: '#ffd86a', g: 1, ring: '#ffc04a' },
  ravana: { hand: ['#8a3cff', '#f0c0ff'], back: ['#5a1aba', '#ffb04a'], look: 'dark', bits: '#c88aff', g: -1, ring: '#a45cff' },
  karna: { hand: ['#ffb02a', '#fff6d0'], back: ['#ff7a14', '#ffe08a'], look: 'light', bits: '#fff0b0', g: 0, ring: '#ffd070' },
  indra: { hand: ['#3a9aff', '#ffffff'], back: ['#5ab8ff', '#ffe08a'], look: 'storm', bits: '#d8f2ff', g: 6, bolt: true, ring: '#8ad0ff' },
  ram: { hand: ['#4f9aff', '#e8f8ff'], back: ['#ffb02a', '#fff6d0'], look: 'light', bits: '#a8d0ff', g: 0, ring: '#7ab8ff' },
  agni: { hand: ['#ff3a08', '#ffd23a'], back: ['#ff5a14', '#ffc53a'], look: 'fire', bits: '#ffb83a', g: -4, fire: true, ring: '#ff7a2a' },
  ganesha: { hand: ['#ff9ac0', '#fff0d0'], back: ['#ffc85a', '#ffffff'], look: 'lotus', bits: '#ffb0cc', g: 1, petal: true, ring: '#ffc0d8' },
  durga: { hand: ['#ff3a4a', '#ffe08a'], back: ['#ff7ab0', '#fff0c8'], look: 'lotus', bits: '#ffd27a', g: 1, petal: true, ring: '#ff9a6a' },
  shiva: { hand: ['#3aa8ff', '#e8f8ff'], back: ['#5a7dff', '#d8f4ff'], look: 'water', bits: '#c8f0ff', g: 2, ring: '#8ad8ff' },
  vishnu: { hand: ['#ffd070', '#ffffff'], back: ['#3a7aff', '#b8e0ff'], look: 'cosmic', bits: '#ffe6a8', g: 0, ring: '#ffe08a' },
};
/** the air parting in front of a fast flyer */
const coneM = (c: string, c2: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { c: { value: col(c) }, d: { value: col(c2) }, a: { value: 0 }, uT: time }, vertexShader: 'varying vec2 k; varying vec3 n,v; void main(){ k=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: `uniform vec3 c,d; uniform float a,uT; varying vec2 k; varying vec3 n,v; ${NOISE} void main(){ float f=pow(1.-abs(dot(normalize(n),v)),1.5); float z=k.y; float w=fbm(vec2(k.x*14.,z*2.2+uT*5.)),s=fbm(vec2(k.x*44.,z*1.3+uT*8.)); float t=smoothstep(.44,.74,w*.55+s*.6); float e=smoothstep(0.,.10,z)*pow(1.-z,1.3); float b=(f*.55+t*.85)*e; gl_FragColor=vec4(mix(c,d,t*.7+f*.2)*b*a,b*a*.42); }` });
const coneG = new THREE.LatheGeometry([[.02, 0], [.30, .10], [.62, .38], [.92, .95], [1.18, 1.9], [1.42, 3.3], [1.6, 5]].map(p => new THREE.Vector2(p[0], p[1])), 26); { const u = coneG.attributes.uv, p = coneG.attributes.position; for (let i = 0; i < u.count; i++) u.setY(i, p.getY(i) / 5); }
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Vector3();
export class Flight {
  private s: Style; private L: Ribbon; private R: Ribbon; private B: Ribbon; private cone: THREE.Mesh; private m: THREE.ShaderMaterial; private on = 0; private fast = false; private n = 0; private bolt = 0; private spray = 0; g = new THREE.Group();
  constructor(private fx: Fx, id: string) { const s = (this.s = STYLE[id] ?? STYLE.ram); this.L = new Ribbon(30, s.hand[0], s.hand[1], .20); this.R = new Ribbon(30, s.hand[0], s.hand[1], .20); this.B = new Ribbon(34, s.back[0], s.back[1], .62); this.m = coneM(s.hand[0], s.hand[1]); this.cone = mesh(coneG, this.m); this.cone.renderOrder = 5; this.g.add(this.L.mesh, this.R.mesh, this.B.mesh, this.cone); this.g.visible = false; }
  step(rig: Rig, p: THREE.Vector3, vx: number, vy: number, vz: number, fly: boolean, size: number, self: boolean, boxes: Boxes, dt: number) {
    const v = Math.hypot(vx, vy, vz), s = this.s, fx = this.fx, want = fly ? clamp((v - 3) / 8) : 0; this.on += (want - this.on) * Math.min(1, dt * (want > this.on ? 6 : 3)); if (this.on < .02) { if (this.g.visible) this.g.visible = false; this.fast = false; this.n = 0; return; } const fresh = !this.g.visible; this.g.visible = true; const k = size, steps = fresh ? 1 : Math.max(1, Math.min(3, Math.round(dt * 60)));
    rig.hand('L', A); this.go(this.L, A, steps, dt, vx, vy, vz); this.L.fade(this.on * .95); rig.hand('R', A); this.go(this.R, A, steps, dt, vx, vy, vz); this.R.fade(this.on * .95); M.set(p.x, p.y + .95 * k, p.z); this.go(this.B, M, steps, dt, vx, vy, vz); this.B.fade(this.on * .62);
    const f = clamp((v - 11) / 6); this.m.uniforms.a.value += (f * (self ? .62 : .8) - this.m.uniforms.a.value) * Math.min(1, dt * 5); this.cone.visible = this.m.uniforms.a.value > .02; if (v > 1) { D.set(vx, vy, vz).divideScalar(v); this.cone.quaternion.copy(Q.setFromUnitVectors(UP, A.copy(D).negate())); this.cone.position.copy(M).addScaledVector(D, 1.75 * k); this.cone.scale.set(k * .80, k * (.7 + .4 * f), k * .80); }
    if (v > 14.5 && !this.fast) { this.fast = true; for (let i = 0; i < 3; i++) this.hoop(M, D, k * (2.4 + i * 1.5), s.ring, .5 + i * .14, i * .7 * k); flare(fx, M.x, M.y, M.z, 5 * k, s.hand[0], s.hand[1], .4, 14); fx.sparks(M.x, M.y, M.z, 34, col(s.bits), 9, .4, 3, .7); if (self) fx.bump(.28); } if (v < 11) this.fast = false;
    this.n += dt * (8 + v * 2.2) * (self ? 1 : .6) * fx.glow; while (this.n > 1) { this.n--; const b = Math.random() * .6, x = M.x - vx * b * .1 + rnd(-.4, .4) * k, y = M.y - vy * b * .1 + rnd(-.4, .4) * k, z = M.z - vz * b * .1 + rnd(-.4, .4) * k; fx.sparks(x, y, z, 1, col(s.bits), 1.3, s.petal ? .5 : .34, s.g, 1.1); if (s.fire && Math.random() < .55) fx.blast(x - vx * .06, y, z - vz * .06, .75 * k, 'fire', 1, .5); if (s.look === 'dark' && Math.random() < .3) fx.blast(x - vx * .07, y, z - vz * .07, .8 * k, 'dark', 1, .4); if (s.look === 'water' && Math.random() < .35) fx.puff(x - vx * .06, y, z - vz * .06, 1, '#d8f0ff', .7, .5, .2); }
    if (s.bolt) { this.bolt -= dt; if (this.bolt < 0) { this.bolt = rnd(.10, .28); fx.bolt(new THREE.Vector3(M.x + rnd(-.6, .6), M.y + rnd(-.6, .8), M.z + rnd(-.6, .6)), new THREE.Vector3(M.x - vx * .16 + rnd(-1.4, 1.4), M.y - vy * .16 + rnd(-1.2, 1.2), M.z - vz * .16 + rnd(-1.4, 1.4)), '#6ab8ff', .035, .14); } }
    // low over water it throws up spray, over land dust and petals
    if (p.y < 5 && v > 8) { this.spray += dt * v; while (this.spray > 1.6) { this.spray -= 1.6; const e = (1 - p.y / 5), wet = nearWater(boxes, p.x, p.z); for (const o of [-1, 1]) { const x = p.x + (-D.z) * o * .9 * k, z = p.z + D.x * o * .9 * k; if (wet) { fx.sparks(x, LAND_Y + .2, z, 5, col('#d8f4ff'), 5.5 * e + 1, .34, 13, .8); fx.puff(x, .3, z, 2, '#e8f8ff', .8, 2.2, 2.4 * e); } else fx.puff(x, .25, z, 1, '#d8c8a4', .9, 2.4, 1.2 * e); } if (wet) fx.ring(p.x, LAND_Y, p.z, 2.2, '#c8f0ff', .5, .5); } }
  }
  private go(r: Ribbon, p: THREE.Vector3, n: number, dt: number, vx: number, vy: number, vz: number) { for (let i = n - 1; i >= 0; i--) { const b = i / n * dt; r.step(p.x - vx * b, p.y - vy * b, p.z - vz * b); } }
  private hoop(p: THREE.Vector3, d: THREE.Vector3, r: number, c: string, life: number, back: number) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: col(c) }, a: { value: 1 }, uT: time }, vertexShader: 'varying vec2 k; void main(){k=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 k; uniform vec3 c; uniform float a,uT; ${NOISE} void main(){ float r=length(k),n=fbm(vec2(atan(k.y,k.x)*3.,uT*2.)); float w=smoothstep(.16,.0,abs(r-.84+n*.10)); gl_FragColor=vec4((c*w+vec3(1.)*pow(w,5.)*.6)*a,1.); }` }), o = mesh(new THREE.PlaneGeometry(2, 2), m); o.position.copy(p).addScaledVector(d, -back); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); this.fx.text(o, life, t => { o.scale.setScalar(r * (.25 + .75 * (1 - (1 - t) ** 3))); m.uniforms.a.value = (1 - t) ** 1.3 * .9; if (t >= 1) { m.dispose(); o.geometry.dispose(); } }); }
  /** the first moment in the air */
  rise(x: number, y: number, z: number, k: number) { const s = this.s, p = { x, y, z }; spiral(this.fx, () => p, 1.1 * k, 3.4 * k, s.hand[0], s.hand[1], .7, 4, .24, 1.4); this.fx.ring(x, y, z, 4 * k, s.ring, .55, .9); flare(this.fx, x, y + .5, z, 4 * k, s.hand[0], s.hand[1], .35, 12); this.fx.puff(x, y + .1, z, 10, '#e8d8bc', 1.4, 6, .6); }
  kill() { this.L.kill(); this.R.kill(); this.B.kill(); this.m.dispose(); }
}
void TAU;
