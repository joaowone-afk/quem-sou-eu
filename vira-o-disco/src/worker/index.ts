import type { MusicRoom } from './room';
export { MusicRoom } from './room';

export interface Env {
  ROOMS: DurableObjectNamespace<MusicRoom>;
  DB: D1Database;
  ASSETS: Fetcher;
}

// Sem 0/O, 1/I/L para facilitar a digitação. 31^6 ≈ 887 milhões de códigos.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJKMNP-Z2-9]{6}$/;

function randomCode(): string {
  let out = '';
  while (out.length < 6) {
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

    if (url.pathname === '/api/health') {
      try {
        const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM cards WHERE active = 1').first<{ n: number }>();
        return json({ ok: (row?.n ?? 0) > 0, cards: row?.n ?? 0 });
      } catch {
        return json({ ok: false, error: 'Banco D1 sem migrations/seed.' }, 503);
      }
    }

    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      const body = await req.json<{ hostId?: unknown }>().catch(() => null);
      const hostId = typeof body?.hostId === 'string' && /^[0-9a-f]{32}$/.test(body.hostId) ? body.hostId : undefined;
      for (let i = 0; i < 5; i++) {
        const code = randomCode();
        const token = await stub(code).init(code, hostId);
        if (token) return json({ code, token }, 201);
      }
      return json({ error: 'Não foi possível criar a sala.' }, 503);
    }

    const room = /^\/api\/rooms\/([^/]+)$/.exec(url.pathname);
    if (room && req.method === 'GET') {
      const ok = CODE.test(room[1]) && (await stub(room[1]).exists());
      return ok ? json({ ok }) : json({ error: 'Sala não encontrada.' }, 404);
    }

    const ws = /^\/ws\/([^/]+)$/.exec(url.pathname);
    if (ws) {
      if (!CODE.test(ws[1])) return json({ error: 'Código inválido.' }, 404);
      if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'WebSocket esperado.' }, 426);
      // Outros sites não podem abrir conexões em nome do jogador.
      const origin = req.headers.get('origin');
      if (origin && new URL(origin).hostname !== url.hostname && !['localhost', '127.0.0.1'].includes(url.hostname)) {
        return json({ error: 'Origem não permitida.' }, 403);
      }
      return stub(ws[1]).fetch(req);
    }

    return json({ error: 'Não encontrado.' }, 404);
  },
} satisfies ExportedHandler<Env>;
