import { DurableObject } from 'cloudflare:workers';
import { DT } from '../shared/data';
import type { ErrCode } from '../shared/net';
import { Room, Saved } from './Room';
import type { Env } from '../../src/server/worker';

const STALE = 10 * 60_000;
/** One Durable Object per room. Owns the sockets, the clock and the saved copy. */
export class ArenaRoom extends DurableObject<Env> {
  private room: Room;
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0; private owed = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = new Room({
      send: (slot, text) => { const ws = this.socket(slot); if (ws) this.write(ws, text); },
      broadcast: text => { for (const ws of this.sockets()) this.write(ws, text); },
      clock: on => this.clock(on),
      save: () => { void this.ctx.storage.put('room', this.room.toJSON()); void this.ctx.storage.setAlarm(Date.now() + (this.room.anyoneOff ? 46_000 : STALE)); },
    });
    // Answered by Cloudflare without waking the room, so an idle lobby costs nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    void ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<Saved>('room');
      if (!saved) return;
      this.room.restore(saved);
      const live = new Set(this.sockets().map(ws => this.slotOf(ws)));
      for (const s of this.room.seats) { if (s.on && !live.has(s.slot)) s.offAt = Date.now(); s.on = live.has(s.slot); }
    });
  }

  async create(code: string) {
    if (this.room.code) return false;
    this.room.code = code; await this.ctx.storage.put('room', this.room.toJSON()); await this.ctx.storage.setAlarm(Date.now() + STALE);
    return true;
  }
  info() { return this.room.code ? { code: this.room.code, players: this.room.seats.length, phase: this.room.phase } : null; }

  async fetch(req: Request) {
    const url = new URL(req.url), pair = new WebSocketPair(), [client, server] = [pair[0], pair[1]];
    const refuse = (code: ErrCode, msg: string) => { server.accept(); server.send(JSON.stringify({ t: 'err', code, msg })); server.close(4000, code); return new Response(null, { status: 101, webSocket: client }); };
    if (!this.room.code) return refuse('missing', 'That room does not exist any more. Check the code, or create a new room.');
    const token = url.searchParams.get('token') ?? '';
    if (!/^[\w-]{16,64}$/.test(token)) return refuse('bad', 'Something is wrong with that link. Please reload.');
    const seat = this.room.join(token, url.searchParams.get('name') ?? '');
    if ('err' in seat) return refuse(seat.err, seat.msg);
    const old = this.socket(seat.slot);
    if (old) { old.serializeAttachment(null); this.write(old, JSON.stringify({ t: 'err', code: 'replaced', msg: 'You opened this room somewhere else.' })); old.close(4001, 'replaced'); }
    this.ctx.acceptWebSocket(server); server.serializeAttachment(seat.slot);
    this.room.connected(seat.slot);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) { const s = this.slotOf(ws); if (s === null) return; if (typeof msg === 'string') this.room.message(s, msg); else this.voice(s, msg); }
  /** Voice: passed straight on to everyone else in the room, never stored. */
  private talk = new Map<number, { t: number; n: number }>();
  private voice(slot: number, data: ArrayBuffer) {
    if (data.byteLength < 8 || data.byteLength > 900) return; const now = Date.now(), q = this.talk.get(slot) ?? { t: now, n: 0 }; if (now - q.t > 1000) { q.t = now; q.n = 0; } this.talk.set(slot, q); if (++q.n > 30) return;
    const out = new Uint8Array(data.byteLength + 1); out[0] = slot; out.set(new Uint8Array(data), 1); for (const ws of this.sockets()) if (this.slotOf(ws) !== slot) try { ws.send(out); } catch { /* the close handler cleans up */ }
  }
  webSocketClose(ws: WebSocket) { this.gone(ws); }
  webSocketError(ws: WebSocket) { this.gone(ws); }
  private gone(ws: WebSocket) { const s = this.slotOf(ws); if (s === null) return; ws.serializeAttachment(null); try { ws.close(1000); } catch { /* already closed */ } this.room.disconnected(s); }

  async alarm() {
    const keep = this.room.sweep();
    if (!keep && !this.sockets().length) { this.clock(false); this.room.code = ''; await this.ctx.storage.deleteAll(); return; }
    await this.ctx.storage.setAlarm(Date.now() + (this.room.anyoneOff ? 46_000 : STALE));
  }

  private slotOf(ws: WebSocket) { const a = ws.deserializeAttachment(); return typeof a === 'number' ? a : null; }
  private sockets() { return this.ctx.getWebSockets().filter(ws => ws.readyState === WebSocket.OPEN && this.slotOf(ws) !== null); }
  private socket(slot: number) { return this.sockets().find(ws => this.slotOf(ws) === slot); }
  private write(ws: WebSocket, text: string) { try { ws.send(text); } catch { /* the close handler cleans up */ } }

  /** Fixed 30 steps a second. Late timers catch up, but never by more than 5 steps. */
  private clock(on: boolean) {
    if (on && !this.timer) {
      this.last = Date.now(); this.owed = 0;
      this.timer = setInterval(() => {
        const now = Date.now(); this.owed = Math.min(this.owed + (now - this.last) / 1000, DT * 5); this.last = now;
        while (this.owed >= DT - 1e-4) { this.owed -= DT; this.room.tick(); }
      }, 1000 * DT);
    } else if (!on && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
}
