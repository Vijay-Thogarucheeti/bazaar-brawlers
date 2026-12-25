/** Keyboard and touch, turned into one small set of buttons. */
export class InputController {
  x = 0; y = 0; attack = false; revive = false; enabled = false; onJump = () => {}; onSpecial = () => {};
  private keys = new Set<string>(); private sx = 0; private sy = 0; private tA = false; private tR = false;
  constructor() {
    addEventListener('keydown', e => {
      if (!this.enabled || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
      this.keys.add(e.code); if (e.code === 'Space') this.onJump(); if (e.code === 'KeyK') this.onSpecial(); this.mix();
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); this.mix(); }); addEventListener('blur', () => this.reset()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });

    const pad = document.querySelector<HTMLElement>('#stick')!, base = pad.querySelector('b')!, knob = pad.querySelector<HTMLElement>('i')!; let id = -1;
    const move = (e: PointerEvent) => {
      const r = base.getBoundingClientRect(), R = r.width / 2; let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      knob.style.transform = `translate(${dx * R * .6}px,${dy * R * .6}px)`; if (l < .18) dx = dy = 0;
      this.sx = Math.round(dx * 8) / 8; this.sy = Math.round(dy * 8) / 8; this.mix(); // coarse steps mean fewer messages
    };
    const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; this.sx = this.sy = 0; knob.style.transform = ''; this.mix(); };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; pad.setPointerCapture(id); move(e); }); pad.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);

    const hold = (sel: string, on: () => void, off = () => {}) => {
      const b = document.querySelector<HTMLElement>(sel)!, up = () => { b.classList.remove('down'); off(); this.mix(); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); on(); this.mix(); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
    };
    hold('#bA', () => (this.tA = true), () => (this.tA = false)); hold('#bR', () => (this.tR = true), () => (this.tR = false)); hold('#bJ', () => this.onJump()); hold('#bS', () => this.onSpecial());
  }
  reset() { this.keys.clear(); this.sx = this.sy = 0; this.tA = this.tR = false; this.mix(); }
  private mix() {
    const k = (...c: string[]) => (c.some(c => this.keys.has(c)) ? 1 : 0), cap = (v: number) => Math.max(-1, Math.min(1, v));
    this.x = cap(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.sx); this.y = cap(k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + this.sy); this.attack = this.tA || !!k('KeyJ'); this.revive = this.tR || !!k('KeyE');
  }
}
