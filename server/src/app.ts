/**
 * Servidor Node: HTTP (site estático + API) e WebSocket (/ws/CODIGO).
 * Usado em desenvolvimento, nos testes e em hospedagens Node/Docker.
 * A versão Cloudflare (worker.ts) usa exatamente a mesma lógica (RoomHost/Room).
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { CharacterBank, randomCode, type RawBank } from './characters.js';
import { RoomHost, type Conn } from './hub.js';
import { saveMatch } from './db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = process.env.STATIC_DIR || path.resolve(here, '../../client/dist');
const CHARACTERS_FILE = process.env.CHARACTERS_FILE || path.resolve(here, '../data/characters.json');
const ROOM_IDLE_TTL_MS = Number(process.env.ROOM_IDLE_TTL_MS || 2 * 60 * 60 * 1000);

export function createGameServer() {
  const bank = new CharacterBank(JSON.parse(readFileSync(CHARACTERS_FILE, 'utf8')) as RawBank);
  const hosts = new Map<string, RoomHost>();
  const origins = (process.env.CLIENT_ORIGIN || '*').split(',').map((s) => s.trim()).filter(Boolean);

  const hostFor = (code: string) => {
    let h = hosts.get(code);
    if (!h) {
      h = new RoomHost(code, bank, (room) => room.results && void saveMatch(room.code, room.matchNumber, room.results));
      hosts.set(code, h);
    }
    return h;
  };

  const cors = (req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin;
    if (origin && (origins.includes('*') || origins.includes(origin))) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'origin');
    }
  };

  const http = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    cors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-methods': 'POST, GET', 'access-control-allow-headers': 'content-type' });
      res.end();
      return;
    }
    if (url.pathname === '/health') {
      json(res, 200, { ok: true, rooms: hosts.size, characters: bank.total });
      return;
    }
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      let code = randomCode();
      while (hosts.get(code)?.reserved || hosts.get(code)?.room) code = randomCode();
      hostFor(code).reserved = true;
      json(res, 200, { code });
      return;
    }
    serveStatic(req, res, url);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', 'http://x');
    const m = url.pathname.match(/^\/ws\/([A-Za-z0-9]{4,8})$/);
    const origin = req.headers.origin;
    if (!m || (origin && !origins.includes('*') && !origins.includes(origin))) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => attach(ws, hostFor(m[1].toUpperCase())));
  });

  const attach = (ws: WebSocket, host: RoomHost) => {
    const conn: Conn = {
      id: randomUUID(),
      lastSeen: Date.now(),
      send: (d) => ws.readyState === ws.OPEN && ws.send(d),
      close: (c, r) => ws.close(c, r),
    };
    host.open(conn);
    ws.on('message', (data) => host.message(conn, String(data)));
    ws.on('close', () => host.closed(conn));
    ws.on('error', () => host.closed(conn));
  };

  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [code, h] of hosts) {
      h.reap(now);
      if (h.isDisposable(now, ROOM_IDLE_TTL_MS)) {
        h.dispose();
        hosts.delete(code);
      }
    }
  }, 15_000);
  sweeper.unref();

  return {
    http,
    hosts,
    bank,
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(sweeper);
        for (const h of hosts.values()) h.dispose();
        for (const c of wss.clients) c.terminate();
        wss.close();
        http.close(() => resolve());
      }),
  };
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

// ------------------------------------------------------------------ arquivos estáticos

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  if (!existsSync(STATIC_DIR)) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Servidor do QUEM SOU EU? no ar. (Frontend não compilado neste servidor.)');
    return;
  }
  const rel = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  let file = path.join(STATIC_DIR, rel);
  if (!file.startsWith(STATIC_DIR) || !existsSync(file) || statSync(file).isDirectory()) {
    file = path.join(STATIC_DIR, 'index.html'); // SPA
  }
  const ext = path.extname(file);
  const immutable = file.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') res.end();
  else if (ext === '.html') res.end(readFileSync(file));
  else createReadStream(file).pipe(res);
}
