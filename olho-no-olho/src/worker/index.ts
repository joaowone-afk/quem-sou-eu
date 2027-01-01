import type { GameRoom } from './room';
export { GameRoom } from './room';

export interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>;
  ASSETS: Fetcher;
}

// Sem 0/O e 1/I/L para facilitar a digitação.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJKMNP-Z2-9]{5}$/;

function randomCode(): string {
  let out = '';
  while (out.length < 5) {
    const [b] = crypto.getRandomValues(new Uint8Array(1));
    if (b < 248) out += ALPHABET[b % 31]; // 248 = 31*8, evita viés
  }
  return out;
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(code));

    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      for (let i = 0; i < 5; i++) {
        const code = randomCode();
        if (await stub(code).init()) return json({ code }, 201);
      }
      return json({ error: 'Não foi possível criar a sala.' }, 503);
    }

    const ws = /^\/ws\/([^/]+)$/.exec(url.pathname);
    if (ws) {
      if (!CODE.test(ws[1])) return json({ error: 'Código inválido.' }, 404);
      if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'WebSocket esperado.' }, 426);
      return stub(ws[1]).fetch(req);
    }

    return json({ error: 'Não encontrado.' }, 404);
  },
} satisfies ExportedHandler<Env>;
