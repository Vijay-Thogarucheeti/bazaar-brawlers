import { BAL, DT } from '../../shared/config';
import { A } from '../../shared/protocol';
import { dist, World } from './World';

/** Health kits and reviving teammates. */
export class HealthSystem {
  private next = 6;
  constructor(private w: World) {}
  reset() { this.next = 6; }
  update(fighting: boolean) {
    const w = this.w;
    if (fighting) {
      this.next -= DT;
      if (this.next <= 0) {
        this.next = w.range(...BAL.kitEvery) / (1 + .12 * (w.n - 1));
        if (w.kits.length < 1 + Math.ceil(w.n / 3)) {
          const k = { id: w.id(), x: Math.round(w.range(w.left + 90, w.right - 90)), y: Math.round(w.randLane()), ttl: BAL.kitTtl };
          w.kits.push(k); w.emit('kit', k.x, k.y);
        }
      }
    }
    for (const k of w.kits) {
      k.ttl -= DT;
      // Nearest hurt player takes it. Setting ttl to 0 at once means nobody else can.
      const who = w.up().filter(p => p.hp < BAL.playerHp && p.z < 60 && dist(p.x, p.y, k.x, k.y) < 40).sort((a, b) => dist(a.x, a.y, k.x, k.y) - dist(b.x, b.y, k.x, k.y))[0];
      if (who && k.ttl > 0) {
        const heal = Math.min(BAL.kitHeal, BAL.playerHp - who.hp);
        who.hp += heal; who.stats.kits++; k.ttl = 0; w.emit('take', who.slot, k.x, k.y, Math.round(heal));
      }
    }
    w.kits = w.kits.filter(k => k.ttl > 0);

    const helped = new Set<number>();
    for (const p of w.up()) {
      if (!p.rev || p.stun > 0) continue;
      const down = w.players.filter(q => q.on && q.ko && dist(p.x, p.y, q.x, q.y) < BAL.reviveRange).sort((a, b) => b.reviveT - a.reviveT)[0];
      if (!down) continue;
      helped.add(down.slot);
      down.reviveT += (DT / BAL.reviveTime) * (p.hero.id === 'marigold' ? 2 : 1);
      if (down.reviveT >= 1) {
        down.ko = false; down.hp = BAL.reviveHp; down.inv = 2; down.reviveT = 0; down.anim = A.idle; down.animT = 0;
        p.stats.revives++; w.emit('revive', down.slot, p.slot);
      }
    }
    for (const q of w.players) if (q.ko && !helped.has(q.slot)) q.reviveT = Math.max(0, q.reviveT - DT * .5);
  }
}
