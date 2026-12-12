import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs';
import { randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import type { Ack, ClientToServer, ServerToClient, SessionInfo } from '../../shared/protocol.js';
import { CharacterBank } from './characters.js';
import { GameError, Room, cleanName } from './room.js';
import { saveMatch } from './db.js';

type GameSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, { code?: string; playerId?: string }>;

const here = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = process.env.STATIC_DIR || path.resolve(here, '../../client/dist');
const ROOM_IDLE_TTL_MS = Number(process.env.ROOM_IDLE_TTL_MS || 2 * 60 * 60 * 1000);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O/1/I

export function createGameServer() {
  const bank = new CharacterBank();
  const rooms = new Map<string, Room>();
  const pending = new Set<Room>();

  const origins = (process.env.CLIENT_ORIGIN || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const http = createServer((req, res) => handleHttp(req, res, bank, rooms));
  const io = new Server<ClientToServer, ServerToClient>(http, {
    cors: { origin: origins.includes('*') ? true : origins, credentials: true },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  /** Envia para cada jogador apenas o que ele pode ver (estado personalizado). */
  const flush = (room: Room) => {
    pending.delete(room);
    if (!rooms.has(room.code)) return;
    for (const p of room.players.values()) {
      if (p.socketId) io.to(p.socketId).emit('state', room.viewFor(p.id));
    }
  };

  const hooks = {
    changed(room: Room) {
      // Agrupa várias mudanças do mesmo tick em um único envio.
      if (pending.has(room)) return;
      pending.add(room);
      queueMicrotask(() => flush(room));
    },
    finished(room: Room) {
      if (room.results) void saveMatch(room.code, room.matchNumber, room.results);
    },
  };

  const newCode = () => {
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!rooms.has(c)) return c;
    }
  };

  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (room.emptySince !== null && now - room.emptySince > ROOM_IDLE_TTL_MS) {
        room.dispose();
        rooms.delete(code);
      }
    }
  }, 60_000);
  sweeper.unref();

  io.on('connection', (socket: GameSocket) => {
    const roomOf = () => {
      const code = socket.data.code;
      const room = code ? rooms.get(code) : undefined;
      const pid = socket.data.playerId;
      if (!room || !pid || !room.players.has(pid)) throw new GameError('Você não está em uma sala.');
      return { room, pid };
    };

    const bind = (room: Room, playerId: string) => {
      const prevCode = socket.data.code;
      if (prevCode && prevCode !== room.code) leaveCurrent(false);
      const p = room.players.get(playerId)!;
      if (p.socketId && p.socketId !== socket.id) {
        // A mesma sessão abriu em outra aba/aparelho: a anterior é desconectada.
        io.to(p.socketId).emit('session:replaced');
        io.sockets.sockets.get(p.socketId)?.disconnect(true);
      }
      socket.data.code = room.code;
      socket.data.playerId = playerId;
      room.attach(playerId, socket.id);
      return { code: room.code, playerId, token: p.token } satisfies SessionInfo;
    };

    const leaveCurrent = (remove: boolean) => {
      const code = socket.data.code;
      const pid = socket.data.playerId;
      const room = code ? rooms.get(code) : undefined;
      if (room && pid && room.players.has(pid)) {
        if (remove) room.removePlayer(pid);
        else room.detach(pid, socket.id);
      }
      socket.data.code = undefined;
      socket.data.playerId = undefined;
    };

    /** Envolve um handler: valida, captura erros de regra e responde via ack. */
    const handle =
      <P extends unknown[]>(fn: (...args: P) => unknown) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (...args: [...P, (a: Ack<any>) => void]) => {
        const ack = args[args.length - 1] as unknown;
        const reply = typeof ack === 'function' ? (ack as (a: Ack) => void) : () => {};
        try {
          const data = fn(...(args.slice(0, -1) as P));
          reply({ ok: true, data });
        } catch (e) {
          if (e instanceof GameError) reply({ ok: false, error: e.message });
          else {
            console.error(e);
            reply({ ok: false, error: 'Erro inesperado no servidor.' });
          }
        }
      };

    socket.on('time:sync', (t0, ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });

    socket.on(
      'room:create',
      handle((p: { name: string }) => {
        const name = cleanName(p?.name);
        const room = new Room(newCode(), bank, hooks);
        rooms.set(room.code, room);
        const player = room.addPlayer(name);
        return bind(room, player.id);
      }),
    );

    socket.on(
      'room:join',
      handle((p: { code: string; name: string }) => {
        const code = String(p?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const room = rooms.get(code);
        if (!room) throw new GameError('Sala não encontrada. Confira o código.');
        const player = room.addPlayer(p?.name);
        return bind(room, player.id);
      }),
    );

    socket.on(
      'room:resume',
      handle((p: SessionInfo) => {
        const room = rooms.get(String(p?.code ?? '').toUpperCase());
        const player = room?.players.get(String(p?.playerId));
        if (!room || !player || player.token !== p?.token) throw new GameError('SESSION_EXPIRED');
        return bind(room, player.id);
      }),
    );

    socket.on('room:leave', handle(() => leaveCurrent(true)));

    socket.on('host:rename', handle((p: { playerId: string; name: string }) => {
      const { room, pid } = roomOf();
      room.rename(pid, p?.playerId, p?.name);
    }));
    socket.on('host:kick', handle((p: { playerId: string }) => {
      const { room, pid } = roomOf();
      const target = room.players.get(p?.playerId);
      room.kick(pid, p?.playerId);
      if (target?.socketId) {
        const s = io.sockets.sockets.get(target.socketId);
        s?.emit('kicked', 'Você foi removido da sala pelo HOST.');
        if (s) {
          s.data.code = undefined;
          s.data.playerId = undefined;
        }
      }
    }));
    socket.on('host:reorder', handle((p: { order: string[] }) => {
      const { room, pid } = roomOf();
      if (!Array.isArray(p?.order)) throw new GameError('Ordem inválida.');
      room.reorder(pid, p.order.map(String));
    }));
    socket.on('host:shuffle', handle(() => {
      const { room, pid } = roomOf();
      room.shuffleOrder(pid);
    }));
    socket.on('host:settings', handle((p) => {
      const { room, pid } = roomOf();
      room.updateSettings(pid, (p ?? {}) as never);
    }));
    socket.on('host:start', handle(() => {
      const { room, pid } = roomOf();
      room.start(pid);
    }));
    socket.on('host:playAgain', handle(() => {
      const { room, pid } = roomOf();
      room.playAgain(pid);
    }));
    socket.on('host:transfer', handle((p: { playerId: string }) => {
      const { room, pid } = roomOf();
      room.transferHost(pid, p?.playerId);
    }));

    socket.on('turn:reveal', handle(() => {
      const { room, pid } = roomOf();
      room.reveal(pid);
    }));
    socket.on('turn:check', handle(() => {
      const { room, pid } = roomOf();
      room.check(pid);
    }));
    socket.on('turn:ask', handle(() => {
      const { room, pid } = roomOf();
      room.ask(pid);
    }));
    socket.on('turn:answer', handle((p: { questionId: string; answer: 'yes' | 'no' }) => {
      const { room, pid } = roomOf();
      room.answer(pid, String(p?.questionId), p?.answer);
    }));
    socket.on('turn:guessed', handle(() => {
      const { room, pid } = roomOf();
      room.guessed(pid);
    }));

    socket.on('disconnect', () => leaveCurrent(false));
  });

  return {
    http,
    io,
    rooms,
    bank,
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(sweeper);
        for (const r of rooms.values()) r.dispose();
        io.close(() => resolve());
      }),
  };
}

// ------------------------------------------------------------------ HTTP (estáticos + saúde)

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

function handleHttp(req: IncomingMessage, res: ServerResponse, bank: CharacterBank, rooms: Map<string, Room>) {
  const url = new URL(req.url || '/', 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, characters: bank.total }));
    return;
  }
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
    file = path.join(STATIC_DIR, 'index.html'); // SPA fallback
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
