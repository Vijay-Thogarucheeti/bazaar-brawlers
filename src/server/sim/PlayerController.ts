import { DT } from '../../shared/config';
import { jump, stepMove } from '../../shared/movement';
import { A } from '../../shared/protocol';
import { AbilitySystem } from './AbilitySystem';
import { World } from './World';

/** Turns button presses into movement and attacks. Cooldowns are checked here, never in the browser. */
export class PlayerController {
  constructor(private w: World, private ab: AbilitySystem) {}
  update() {
    const w = this.w;
    for (const p of w.players) {
      if (!p.on) continue;
      p.atkCd = Math.max(0, p.atkCd - DT); p.specCd = Math.max(0, p.specCd - DT);
      p.inv = Math.max(0, p.inv - DT); p.stun = Math.max(0, p.stun - DT); p.animT = Math.max(0, p.animT - DT); p.wantSpec = Math.max(0, p.wantSpec - DT);
      if (p.ko) { p.anim = A.ko; p.wantJump = false; p.wantSpec = 0; p.x = Math.max(w.left + 24, Math.min(w.right - 24, p.x)); if (p.z > 0) stepMove(p, 0, 0, 0, w.left, w.right, DT); continue; }
      const free = p.stun <= 0 && p.dash <= 0;
      if (free) {
        if (Math.abs(p.mx) > .15 && p.anim !== A.attack) p.face = p.mx > 0 ? 1 : -1;
        if (p.wantJump && jump(p)) w.emit('jump', p.slot);
        if (p.wantSpec > 0 && p.specCd <= 0) { p.wantSpec = 0; this.ab.special(p); }
        else if (p.atk && p.atkCd <= 0 && !p.rev) { if (Math.abs(p.mx) > .15) p.face = p.mx > 0 ? 1 : -1; this.ab.basic(p); }
      }
      p.wantJump = false;
      const slowed = p.rev ? 0.25 : 1; // reviving means nearly standing still
      stepMove(p, free ? p.mx * slowed : 0, free ? p.my * slowed : 0, p.hero.speed, w.left, w.right, DT);
      if (p.animT <= 0) {
        const m = Math.hypot(p.mx, p.my);
        p.anim = p.z > 0 ? A.jump : m > .15 && free ? (p.runT > .7 ? A.run : A.walk) : A.idle;
      }
    }
  }
}
