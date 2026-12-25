import type { GameRoom } from './GameRoom';
export { GameRoom } from './GameRoom';
export interface Env { ROOMS: DurableObjectNamespace<GameRoom>; ASSETS: Fetcher }

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LETTERS[b % LETTERS.length]).join('');
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const room = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(code));
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      for (let i = 0; i < 6; i++) { const code = newCode(); if (await room(code).create(code)) return json({ code }); }
      return json({ error: 'Could not create a room. Please try again.' }, 503);
    }
    const m = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{5})(\/ws)?$/);
    if (m && m[2]) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket expected' }, 426);
      const origin = req.headers.get('Origin'); // other websites may not drive this game
      if (origin && new URL(origin).host !== url.host) return json({ error: 'Wrong origin' }, 403);
      return room(m[1]).fetch(req);
    }
    if (m) { const info = await room(m[1]).info(); return info ? json(info) : json({ error: 'That room does not exist.' }, 404); }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
