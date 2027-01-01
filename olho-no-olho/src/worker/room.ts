import { DurableObject } from 'cloudflare:workers';
import { apply, newRound, viewFor, type Seat, type State } from '../shared/game';
import type { ClientMsg, ServerMsg } from '../shared/protocol';
import type { Env } from './index';

const TTL_MS = 6 * 3600_000; // salas paradas por 6 h são apagadas
type Attachment = { seat: Seat | null };
type Room = { tokens: string[]; game: State | null };

const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** Uma instância por sala: dona dos segredos, das regras e dos WebSockets. */
export class GameRoom extends DurableObject<Env> {
  private room: Room | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>('room')) ?? null;
    });
  }

  /** Cria a sala. Devolve false se o código já estiver em uso. */
  async init(): Promise<boolean> {
    if (this.room) return false;
    this.room = { tokens: [], game: null };
    await this.save();
    return true;
  }

  async fetch(): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ seat: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 500) return;
    let msg: ClientMsg;
    try { msg = JSON.parse(raw); } catch { return; }
    const room = this.room;
    if (!room) return this.send(ws, { t: 'error', code: 'no_room', error: 'Esta sala não existe ou já expirou.' });

    if (msg?.t === 'hello') {
      let seat = typeof msg.token === 'string' ? room.tokens.indexOf(msg.token) : -1;
      if (seat < 0) {
        if (room.tokens.length >= 2) return this.send(ws, { t: 'error', code: 'full', error: 'A sala já tem duas pessoas.' });
        const token = crypto.randomUUID();
        seat = room.tokens.push(token) - 1;
        if (room.tokens.length === 2) room.game = newRound(1, random);
        this.send(ws, { t: 'joined', token });
      }
      ws.serializeAttachment({ seat: seat as Seat } satisfies Attachment);
      await this.save();
      return this.broadcast();
    }

    if (msg?.t === 'action') {
      const { seat } = ws.deserializeAttachment() as Attachment;
      if (seat === null || !room.game || !msg.action) return;
      const next = apply(room.game, seat, msg.action, random);
      if (!next) return;
      room.game = next;
      await this.save();
      this.broadcast();
    }
  }

  webSocketClose(ws: WebSocket) { this.broadcast(ws); }
  webSocketError(ws: WebSocket) { this.broadcast(ws); }

  async alarm() {
    for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'Sala expirada');
    this.room = null;
    await this.ctx.storage.deleteAll();
  }

  private async save() {
    await this.ctx.storage.put('room', this.room);
    await this.ctx.storage.setAlarm(Date.now() + TTL_MS);
  }

  private broadcast(leaving?: WebSocket) {
    const sockets = this.ctx.getWebSockets().filter((w) => w !== leaving);
    const seatOf = (w: WebSocket) => (w.deserializeAttachment() as Attachment).seat;
    for (const ws of sockets) {
      const seat = seatOf(ws);
      if (seat === null) continue;
      this.send(ws, {
        t: 'state',
        view: this.room?.game ? viewFor(this.room.game, seat) : null,
        rivalOnline: sockets.some((w) => seatOf(w) !== null && seatOf(w) !== seat),
      });
    }
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    try { ws.send(JSON.stringify(msg)); } catch { /* conexão já encerrada */ }
  }
}
