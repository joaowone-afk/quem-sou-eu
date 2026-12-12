/**
 * Versão Cloudflare Workers (plano grátis, sem cartão).
 * - Cada sala é um Durable Object (GameRoom) identificado pelo código da sala.
 * - O site (client/dist) é servido como Static Assets.
 * A lógica do jogo é a mesma do servidor Node (RoomHost / Room).
 */
import { DurableObject } from 'cloudflare:workers';
import rawBank from '../data/characters.json';
import { CharacterBank, randomCode, type RawBank } from './characters.js';
import { RoomHost, type Conn } from './hub.js';
import { configureTiming } from './room.js';

interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>;
  ASSETS: Fetcher;
  TIME_SCALE?: string;
  HOST_GRACE_MS?: string;
}

const bank = new CharacterBank(rawBank as RawBank);

export class GameRoom extends DurableObject<Env> {
  private host: RoomHost | null = null;
  private reaper: ReturnType<typeof setInterval> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    configureTiming({ timeScale: env.TIME_SCALE, hostGraceMs: env.HOST_GRACE_MS });
  }

  private hostFor(code: string) {
    if (!this.host) this.host = new RoomHost(code, bank);
    return this.host;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const code = (url.searchParams.get('code') || '').toUpperCase();
    if (!code) return new Response('code', { status: 400 });
    const host = this.hostFor(code);

    if (url.pathname === '/reserve') {
      if (host.reserved || host.room) return new Response('taken', { status: 409 });
      host.reserved = true;
      return new Response('ok');
    }

    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const conn: Conn = {
      id: crypto.randomUUID(),
      lastSeen: Date.now(),
      send: (d) => server.send(d),
      close: (c, r) => server.close(c, r),
    };
    host.open(conn);
    server.addEventListener('message', (ev) => host.message(conn, typeof ev.data === 'string' ? ev.data : ''));
    server.addEventListener('close', () => {
      host.closed(conn);
      this.stopReaperIfIdle();
    });
    server.addEventListener('error', () => host.closed(conn));
    if (!this.reaper) this.reaper = setInterval(() => host.reap(), 15_000);
    return new Response(null, { status: 101, webSocket: client });
  }

  private stopReaperIfIdle() {
    if (this.reaper && this.host && this.host.connectionCount === 0) {
      clearInterval(this.reaper);
      this.reaper = null;
    }
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === '/health') return json({ ok: true, characters: bank.total, runtime: 'cloudflare' });

    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      for (let i = 0; i < 8; i++) {
        const code = randomCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        const r = await stub.fetch(`https://room/reserve?code=${code}`);
        if (r.ok) return json({ code });
      }
      return json({ error: 'Tente novamente.' }, 503);
    }

    const m = url.pathname.match(/^\/ws\/([A-Za-z0-9]{4,8})$/);
    if (m) {
      const code = m[1].toUpperCase();
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(new Request(`https://room/ws?code=${code}`, req));
    }

    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
