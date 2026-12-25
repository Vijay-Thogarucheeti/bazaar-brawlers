import type { ArenaRoom } from '../../src3d/server/ArenaRoom';
import type { GameRoom } from './GameRoom';
export { ArenaRoom } from '../../src3d/server/ArenaRoom';
export { GameRoom } from './GameRoom';
export interface Env { ROOMS: DurableObjectNamespace<GameRoom>; ARENAS: DurableObjectNamespace<ArenaRoom>; ASSETS: Fetcher }

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LETTERS[b % LETTERS.length]).join('');
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // /api/... is the first game, /3d/api/... is Devasura. Same rules, separate rooms.
    const is3d = url.pathname.startsWith('/3d/'), path = is3d ? url.pathname.slice(3) : url.pathname;
    if (url.pathname === '/') return Response.redirect(new URL('/3d/', url).href, 302); // the main link opens Devasura; the first game stays at /classic
    const room = (code: string) => (is3d ? env.ARENAS.get(env.ARENAS.idFromName(code)) : env.ROOMS.get(env.ROOMS.idFromName(code)));
    if (path === '/api/rooms' && req.method === 'POST') {
      for (let i = 0; i < 6; i++) { const code = newCode(); if (await room(code).create(code)) return json({ code }); }
      return json({ error: 'Could not create a room. Please try again.' }, 503);
    }
    const m = path.match(/^\/api\/rooms\/([A-Z0-9]{5})(\/ws)?$/);
    if (m && m[2]) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket expected' }, 426);
      const origin = req.headers.get('Origin'); // other websites may not drive this game
      if (origin && new URL(origin).host !== url.host) return json({ error: 'Wrong origin' }, 403);
      return room(m[1]).fetch(req);
    }
    if (m) { const info = await room(m[1]).info(); return info ? json(info) : json({ error: 'That room does not exist.' }, 404); }
    if (path.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    if (is3d && path.startsWith('/r/')) return env.ASSETS.fetch(new Request(new URL('/3d/', url), req)); // invite links open the 3D game
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
