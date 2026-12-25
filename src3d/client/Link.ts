import { Room } from '../server/Room';
import { DT } from '../shared/data';
import type { ClientMsg, ServerMsg } from '../shared/net';
type Status = 'connecting' | 'open' | 'retry' | 'closed';
/** The WebSocket link: joins, reconnects by itself, measures delay. Solo practice runs the same room code in the browser. */
export class Link {
  rtt = 0; code = '';
  private ws: WebSocket | null = null; private tries = 0; private stop = true; private pinger = 0; private pingAt = 0; private heardAt = 0;
  private local: Room | null = null; private localTimer = 0; private name = ''; private seats = new Map<string, string>();
  onVoice: (d: ArrayBuffer) => void = () => {};
  /** voice goes out only when the line is free, so it never slows the game */
  sendVoice(b: Uint8Array) { if (!this.local && this.ws?.readyState === 1 && this.ws.bufferedAmount < 12000) this.ws.send(b as Uint8Array<ArrayBuffer>); }
  constructor(private onMsg: (m: ServerMsg) => void, private onBad: (bad: boolean) => void) {}
  private onStatus(s: Status) { this.onBad(s === 'retry'); }
  get solo() { return !!this.local; }

  static async create(): Promise<string> { const d = await (await fetch('/3d/api/rooms', { method: 'POST' })).json() as { code?: string; error?: string }; if (!d.code) throw new Error(d.error ?? 'Could not create a room. Please try again.'); return d.code; }
  static async exists(code: string) { const r = await fetch('/3d/api/rooms/' + code); if (r.status === 404) return false; if (!r.ok) throw new Error('The server is not answering. Please try again.'); return true; }

  /** A private seat key, kept for this tab, so a dropped player gets the same seat back. */
  private token() {
    const k = 'dv-seat-' + this.code; let t = this.seats.get(k) ?? null; if (!t) try { t = sessionStorage.getItem(k); } catch { /* storage blocked */ }
    if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem(k, t); } catch { /* storage blocked */ } }
    this.seats.set(k, t); return t;
  }
  join(code: string, name: string) { this.hangUp(); this.code = code; this.name = name; this.stop = false; this.tries = 0; this.rtt = 0; this.open(); }
  private open() {
    this.onStatus(this.tries ? 'retry' : 'connecting');
    const u = new URL(`/3d/api/rooms/${this.code}/ws`, location.href); u.protocol = u.protocol.replace('http', 'ws'); u.search = new URLSearchParams({ token: this.token(), name: this.name }).toString();
    const ws = (this.ws = new WebSocket(u)); ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      this.tries = 0; this.heardAt = performance.now(); this.onStatus('open'); clearInterval(this.pinger);
      this.pinger = window.setInterval(() => { if (performance.now() - this.heardAt > 9000) { ws.onclose = null; ws.close(); this.lost(); } else if (ws.readyState === 1) { this.pingAt = performance.now(); ws.send('ping'); } }, 2000);
    };
    ws.onmessage = e => {
      if (ws !== this.ws) return; this.heardAt = performance.now();
      if (e.data === 'pong') { const r = this.heardAt - this.pingAt; this.rtt = this.rtt ? this.rtt * .7 + r * .3 : r; return; }
      if (typeof e.data !== 'string') return this.onVoice(e.data as ArrayBuffer);
      const m = JSON.parse(e.data) as ServerMsg; if (m.t === 'err') this.stop = true; this.onMsg(m);
    };
    ws.onclose = () => { if (ws === this.ws) this.lost(); };
  }
  private lost() { clearInterval(this.pinger); if (this.stop) return this.onStatus('closed'); this.tries++; this.onStatus('retry'); setTimeout(() => { if (!this.stop) this.open(); }, Math.min(5000, 300 * 2 ** this.tries) + Math.random() * 400); }

  practice(name: string) {
    this.hangUp(); this.rtt = 0; this.code = 'SOLO'; this.onStatus('open');
    const say = (t: string) => queueMicrotask(() => { if (this.local) this.onMsg(JSON.parse(t)); });
    const clock = (on: boolean) => { clearInterval(this.localTimer); this.localTimer = 0; if (!on) return; let last = performance.now(), owed = 0; this.localTimer = window.setInterval(() => { const n = performance.now(); owed = Math.min(owed + (n - last) / 1000, DT * 5); last = n; while (owed >= DT) { owed -= DT; r.tick(); } }, 1000 * DT); };
    const r = (this.local = new Room({ send: (_s, t) => say(t), broadcast: say, save() {}, clock })); r.code = 'SOLO';
    const s = r.join('solo-solo-solo-solo', name); if ('slot' in s) r.connected(s.slot);
  }
  send(m: ClientMsg) { const t = JSON.stringify(m); if (this.local) this.local.message(0, t); else if (this.ws?.readyState === 1) this.ws.send(t); }
  leave() { this.send({ t: 'leave' }); this.hangUp(); }
  private hangUp() { this.stop = true; clearInterval(this.pinger); clearInterval(this.localTimer); this.local = null; const w = this.ws; this.ws = null; if (w) { w.onclose = null; w.close(); } }
}
