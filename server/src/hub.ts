/**
 * RoomHost: liga as conexões WebSocket de UMA sala às regras do jogo (Room).
 * Não depende de Node nem de Cloudflare — os dois servidores (server/src/app.ts e
 * server/src/worker.ts) apenas entregam mensagens para cá.
 */
import type { Ack, ClientEvent, SessionInfo, WireIn, WireOut } from '../../shared/protocol.js';
import type { CharacterBank } from './characters.js';
import { GameError, Room, cleanName } from './room.js';

export interface Conn {
  id: string;
  playerId?: string;
  lastSeen: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

/** Conexões sem nenhuma mensagem há mais tempo que isso são consideradas mortas. */
export const IDLE_CONN_MS = 45_000;

export class RoomHost {
  room: Room | null = null;
  reserved = false;
  readonly createdAt = Date.now();
  private conns = new Set<Conn>();
  private flushQueued = false;

  constructor(
    readonly code: string,
    private bank: CharacterBank,
    private onFinished?: (room: Room) => void,
  ) {}

  get connectionCount() {
    return this.conns.size;
  }

  /** Sala pode ser apagada: ninguém conectado e (sem jogo criado há 10 min, ou vazia há muito tempo). */
  isDisposable(now: number, idleTtl: number) {
    if (this.conns.size > 0) return false;
    if (!this.room) return now - this.createdAt > 10 * 60_000;
    return this.room.emptySince !== null && now - this.room.emptySince > idleTtl;
  }

  dispose() {
    this.room?.dispose();
  }

  open(conn: Conn) {
    this.conns.add(conn);
  }

  closed(conn: Conn) {
    this.conns.delete(conn);
    if (conn.playerId && this.room?.players.has(conn.playerId)) this.room.detach(conn.playerId, conn.id);
    conn.playerId = undefined;
  }

  /** Fecha conexões que pararam de responder (celular bloqueado, rede caiu sem aviso). */
  reap(now = Date.now()) {
    for (const c of this.conns) {
      if (now - c.lastSeen > IDLE_CONN_MS) {
        try {
          c.close(4000, 'timeout');
        } catch {
          /* já fechada */
        }
        this.closed(c);
      }
    }
  }

  message(conn: Conn, raw: string) {
    conn.lastSeen = Date.now();
    let msg: WireIn;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg.e !== 'string') return;
    if (msg.e === 'ping') {
      this.send(conn, { e: 'pong' });
      return;
    }
    let ack: Ack;
    try {
      ack = { ok: true, data: this.dispatch(conn, msg.e, msg.p as never) };
    } catch (e) {
      if (e instanceof GameError) ack = { ok: false, error: e.message };
      else {
        console.error(e);
        ack = { ok: false, error: 'Erro inesperado no servidor.' };
      }
    }
    if (typeof msg.i === 'number') this.send(conn, { a: msg.i, r: ack });
  }

  // ------------------------------------------------------------------

  private send(conn: Conn, out: WireOut) {
    try {
      conn.send(JSON.stringify(out));
    } catch {
      /* conexão fechando */
    }
  }

  private ensureRoom(): Room {
    if (!this.room) throw new GameError('Sala não encontrada. Confira o código.');
    return this.room;
  }

  private me(conn: Conn) {
    const room = this.ensureRoom();
    if (!conn.playerId || !room.players.has(conn.playerId)) throw new GameError('Você não está nesta sala.');
    return { room, pid: conn.playerId };
  }

  private bind(conn: Conn, playerId: string): SessionInfo {
    const room = this.ensureRoom();
    const p = room.players.get(playerId)!;
    if (p.socketId && p.socketId !== conn.id) {
      // Mesma sessão aberta em outra aba/aparelho: a anterior sai.
      for (const other of this.conns) {
        if (other.id === p.socketId) {
          this.send(other, { e: 'session:replaced' });
          other.playerId = undefined;
          try {
            other.close(4001, 'replaced');
          } catch {
            /* ignore */
          }
        }
      }
    }
    conn.playerId = playerId;
    room.attach(playerId, conn.id);
    return { code: this.code, playerId, token: p.token };
  }

  private dispatch(conn: Conn, e: ClientEvent, p: Record<string, unknown> | undefined): unknown {
    const str = (k: string) => String(p?.[k] ?? '');
    switch (e) {
      case 'time:sync':
        return Date.now();

      case 'room:create': {
        if (this.room) throw new GameError('Esta sala já existe.');
        if (!this.reserved) throw new GameError('Sala não encontrada. Confira o código.');
        const name = cleanName(p?.name);
        this.room = new Room(this.code, this.bank, {
          changed: () => this.queueFlush(),
          finished: (r) => this.onFinished?.(r),
        });
        return this.bind(conn, this.room.addPlayer(name).id);
      }
      case 'room:join': {
        const room = this.ensureRoom();
        return this.bind(conn, room.addPlayer(p?.name as string).id);
      }
      case 'room:resume': {
        const player = this.room?.players.get(str('playerId'));
        if (!player || player.token !== str('token')) throw new GameError('SESSION_EXPIRED');
        return this.bind(conn, player.id);
      }
      case 'room:leave': {
        if (conn.playerId && this.room?.players.has(conn.playerId)) this.room.removePlayer(conn.playerId);
        conn.playerId = undefined;
        return null;
      }

      case 'host:rename': {
        const { room, pid } = this.me(conn);
        room.rename(pid, str('playerId'), str('name'));
        return null;
      }
      case 'host:kick': {
        const { room, pid } = this.me(conn);
        const target = room.players.get(str('playerId'));
        room.kick(pid, str('playerId'));
        for (const c of this.conns) {
          if (target && c.id === target.socketId) {
            this.send(c, { e: 'kicked', p: 'Você foi removido da sala pelo HOST.' });
            c.playerId = undefined;
          }
        }
        return null;
      }
      case 'host:reorder': {
        const { room, pid } = this.me(conn);
        if (!Array.isArray(p?.order)) throw new GameError('Ordem inválida.');
        room.reorder(pid, (p.order as unknown[]).map(String));
        return null;
      }
      case 'host:shuffle': {
        const { room, pid } = this.me(conn);
        room.shuffleOrder(pid);
        return null;
      }
      case 'host:settings': {
        const { room, pid } = this.me(conn);
        room.updateSettings(pid, (p ?? {}) as never);
        return null;
      }
      case 'host:start': {
        const { room, pid } = this.me(conn);
        room.start(pid);
        return null;
      }
      case 'host:playAgain': {
        const { room, pid } = this.me(conn);
        room.playAgain(pid);
        return null;
      }
      case 'host:transfer': {
        const { room, pid } = this.me(conn);
        room.transferHost(pid, str('playerId'));
        return null;
      }

      case 'host:beginTurns': {
        const { room, pid } = this.me(conn);
        room.beginTurns(pid);
        return null;
      }
      case 'review:swap': {
        const { room, pid } = this.me(conn);
        room.swapCharacter(pid);
        return null;
      }

      case 'turn:reveal': {
        const { room, pid } = this.me(conn);
        room.reveal(pid);
        return null;
      }
      case 'turn:check': {
        const { room, pid } = this.me(conn);
        room.check(pid);
        return null;
      }
      case 'turn:answer': {
        const { room, pid } = this.me(conn);
        room.answer(pid, p?.answer as never);
        return null;
      }
      case 'turn:guessed': {
        const { room, pid } = this.me(conn);
        room.guessed(pid);
        return null;
      }
      default:
        throw new GameError('Ação desconhecida.');
    }
  }

  /** Envia a cada jogador apenas o que ele pode ver; agrupa mudanças do mesmo instante. */
  private queueFlush() {
    if (this.flushQueued) return;
    this.flushQueued = true;
    queueMicrotask(() => {
      this.flushQueued = false;
      const room = this.room;
      if (!room) return;
      for (const c of this.conns) {
        const pl = c.playerId ? room.players.get(c.playerId) : undefined;
        if (pl && pl.socketId === c.id) this.send(c, { e: 'state', p: room.viewFor(pl.id) });
      }
    });
  }
}
