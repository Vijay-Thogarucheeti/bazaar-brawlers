/** All sound is synthesised here from scratch: no audio files, no samples. */
type Wave = OscillatorType;
/** [wave, from Hz, to Hz, seconds, volume, noise Hz (0 = none), delay] */
type Blip = [Wave, number, number, number, number, number, number?];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12), _ = null;
// Original loops. Numbers are semitones above the root; _ is a rest.
const SONGS: { bpm: number; root: number; wave: Wave; bass: (number | null)[]; lead: (number | null)[] }[] = [
  { bpm: 112, root: 50, wave: 'triangle', bass: [0, _, 0, 7, _, 0, 5, _, 3, _, 3, 10, _, 3, 2, _], lead: [12, _, 15, 14, _, 12, _, 10, 12, _, _, 7, 10, _, 8, _, 7, _, 10, 12, _, 15, _, 17, 15, _, 14, _, 10, _, _, _] },
  { bpm: 132, root: 45, wave: 'square', bass: [0, 0, _, 0, 0, _, 0, 6, 0, 0, _, 0, 8, _, 7, _], lead: [12, _, _, 12, 13, _, 12, _, 7, _, _, 6, 7, _, _, _, 15, _, _, 15, 13, _, 12, _, 8, _, 7, _, _, _, 6, _] },
  { bpm: 124, root: 47, wave: 'sawtooth', bass: [0, _, 7, _, 12, _, 7, _, -4, _, 3, _, 8, _, 3, _], lead: [19, _, 15, _, 14, 15, _, 12, _, _, 11, _, 12, _, _, _, 20, _, 19, _, 15, 14, _, 11, _, _, 12, 14, 15, _, _, _] },
];
const BANK: Record<string, Blip[]> = {
  hit: [['square', 210, 70, .08, .3, 1400]], hurt: [['sawtooth', 300, 90, .18, .35, 700]], jump: [['sine', 260, 520, .14, .3, 0]], die: [['square', 320, 50, .22, .25, 900]], ko: [['sawtooth', 400, 60, .6, .4, 300]],
  kit: [['sine', 880, 880, .09, .2, 0]], take: [['sine', 660, 660, .09, .35, 0], ['sine', 990, 990, .16, .35, 0, .08]], revive: [['triangle', 440, 440, .12, .4, 0], ['triangle', 660, 660, .12, .4, 0, .1], ['triangle', 880, 880, .25, .4, 0, .2]],
  boom: [['sine', 150, 32, .4, .8, 260]], beam: [['sawtooth', 700, 180, .45, .28, 2600]], tell: [['square', 620, 620, .05, .1, 0]], roar: [['sawtooth', 120, 45, .9, .6, 400], ['square', 90, 38, .9, .3, 0]], block: [['triangle', 1500, 1200, .07, .2, 0]], eshot: [['triangle', 900, 400, .1, .14, 0]], click: [['triangle', 700, 900, .05, .3, 0]],
  win: [523, 659, 784, 1047].map((f, i): Blip => ['triangle', f, f, i > 2 ? .5 : .16, .4, 0, i * .15]), lose: [392, 330, 247].map((f, i): Blip => ['triangle', f, f, i > 1 ? .7 : .25, .4, 0, i * .22]),
  // a_ is each hero's basic attack, s_ their special
  a_saffron: [['triangle', 780, 640, .12, .25, 2200]], a_dhola: [['sine', 180, 80, .14, .6, 500]], a_patang: [['sine', 900, 1500, .1, .12, 4200]], a_nectar: [['sawtooth', 230, 260, .13, .14, 0]], a_kanch: [['sine', 2100, 1700, .1, .16, 6000]], a_tick: [['square', 1300, 1100, .035, .16, 3000]], a_marigold: [['sine', 520, 760, .08, .22, 0]], a_brine: [['sawtooth', 150, 90, .12, .2, 900]], a_pip: [['square', 500, 760, .05, .15, 0]], a_tuk: [['square', 170, 120, .09, .24, 600]],
  s_saffron: [['sawtooth', 90, 200, .5, .3, 900]], s_dhola: [['sine', 130, 36, .7, 1, 200]], s_patang: [['sine', 2400, 500, .28, .25, 6500]], s_nectar: [['sawtooth', 190, 280, .7, .3, 0], ['sawtooth', 197, 290, .7, .3, 0]], s_kanch: [['sine', 2600, 1200, .3, .22, 7000], ['sine', 1900, 900, .3, .2, 5000, .06]], s_tick: [['square', 1000, 1000, .05, .3, 0], ['square', 750, 750, .05, .3, 0, .25], ['square', 1000, 1000, .05, .3, 0, .5]], s_marigold: [['sine', 520, 1050, .35, .35, 0], ['sine', 660, 1320, .35, .25, 0, .08]], s_brine: [['sawtooth', 70, 190, .4, .4, 500], ['sine', 120, 35, .4, .8, 250, .4]], s_pip: [['triangle', 700, 1400, .12, .3, 0], ['triangle', 900, 1800, .12, .3, 0, .1]], s_tuk: [['sawtooth', 110, 330, .5, .4, 700], ['square', 440, 440, .18, .2, 0]],
};
export class AudioManager {
  private ctx: AudioContext | null = null; private music!: GainNode; private sfx!: GainNode; private noise!: AudioBuffer;
  private song = -1; private step = 0; private nextAt = 0; private fast = false; private recent = new Map<string, number>(); private mv = .5; private sv = .7;
  /** Browsers only allow sound after a tap or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const c = (this.ctx = new AudioContext()), comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.music = c.createGain(); this.sfx = c.createGain(); this.music.connect(comp); this.sfx.connect(comp);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.volume(this.mv, this.sv); setInterval(() => this.pump(), 60);
    } catch { this.ctx = null; }
  }
  volume(m: number, s: number) { this.mv = m; this.sv = s; if (this.ctx) { this.music.gain.value = m * .32; this.sfx.gain.value = s * .6; } }
  play(level: number, boss = false) { if (level !== this.song) { this.song = level; this.step = 0; } this.fast = boss; }
  private pump() {
    const c = this.ctx!, s = SONGS[this.song]; if (c.state !== 'running' || !s || document.hidden) return; if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + .05;
    while (this.nextAt < c.currentTime + .2) {
      const i = this.step++, t = this.nextAt, len = 60 / (s.bpm * (this.fast ? 1.14 : 1)) / 2, b = s.bass[i % s.bass.length], l = s.lead[(i + (Math.floor(i / 64) % 2) * 8) % s.lead.length];
      if (b !== null) this.tone(this.music, 'triangle', hz(s.root - 12 + b), hz(s.root - 12 + b), t, len * .9, .55); if (l !== null && Math.floor(i / 32) % 4 !== 3) this.tone(this.music, s.wave, hz(s.root + 12 + l), hz(s.root + 12 + l), t, len * 1.5, s.wave === 'triangle' ? .3 : .11);
      if (i % 4 === 0 || (this.fast && i % 2 === 0)) this.tone(this.music, 'sine', 130, 42, t, .14, .8); if (i % 8 === 4) this.hiss(this.music, 1800, t, .11, .35); if (i % 2) this.hiss(this.music, 7500, t, .035, .16);
      this.nextAt += len;
    }
  }
  private env(out: AudioNode, t: number, d: number, v: number) { const g = this.ctx!.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(out); return g; }
  private tone(out: AudioNode, w: Wave, f0: number, f1: number, t: number, d: number, v: number) { const o = this.ctx!.createOscillator(); o.type = w; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); o.connect(this.env(out, t, d, v)); o.start(t); o.stop(t + d + .02); }
  private hiss(out: AudioNode, f: number, t: number, d: number, v: number) { const s = this.ctx!.createBufferSource(), q = this.ctx!.createBiquadFilter(); s.buffer = this.noise; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .8; s.connect(q); q.connect(this.env(out, t, d, v)); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
  sound(name: string, vol = 1) {
    const c = this.ctx, b = BANK[name]; if (!c || !b || c.state !== 'running') return; const now = c.currentTime; if (now - (this.recent.get(name) ?? 0) < .045) return; this.recent.set(name, now);
    for (const [w, f0, f1, d, v, n, wait = 0] of b) { this.tone(this.sfx, w, f0, f1, now + wait, d, v * vol); if (n) this.hiss(this.sfx, n, now + wait, d * .8, v * vol); }
  }
}
