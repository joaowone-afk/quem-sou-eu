import { DurableObject } from 'cloudflare:workers';
import { NO_REPEAT_MATCHES, type Action, type Card, type ClientMsg, type JoinRole, type Role, type ServerMsg } from '../shared/types';
import { GameError, apply, createState, join, lobbyView, cardsNeeded, roleOf, viewFor, type Effect, type State } from './game';
import type { Env } from './index';

const TTL_MS = 24 * 3600_000; // salas paradas por 24 h são apagadas
type Attachment = { role: Role | null };

const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Uma instância por sala: dona do estado, das regras e dos WebSockets. */
export class MusicRoom extends DurableObject<Env> {
  private state: State | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private alarmAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<State>('state')) ?? null;
    });
  }

  /** Cria a sala. Devolve null se o código já estiver em uso. */
  async init(code: string, hostId?: string): Promise<string | null> {
    if (this.state) return null;
    const token = newToken();
    this.state = createState(code, token, Date.now(), hostId);
    await this.save();
    return token;
  }

  async exists(): Promise<boolean> { return this.state !== null; }

  async fetch(): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ role: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    // Fila: uma ação que espera o D1 não pode se intercalar com outra.
    const run = this.queue.then(() => this.handle(ws, raw));
    this.queue = run.catch((e) => console.error('room', e));
    return this.queue as Promise<void>;
  }

  webSocketClose(ws: WebSocket) { this.dropped(ws); }
  webSocketError(ws: WebSocket) { this.dropped(ws); }

  async alarm() {
    for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'Sala expirada');
    this.state = null;
    await this.ctx.storage.deleteAll();
  }

  // ───────────────────────────────────────────────

  private async handle(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 2000) return;
    let msg: ClientMsg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const s = this.state;
    if (!s) { this.send(ws, { t: 'error', code: 'no_room', error: 'Esta sala não existe ou já expirou.' }); return; }

    if (msg.t === 'hello') {
      const role = roleOf(s, typeof msg.token === 'string' ? msg.token : null);
      if (!role) {
        if (msg.token) this.send(ws, { t: 'error', code: 'bad_token', error: 'Sua vaga foi liberada pelo host.' });
        this.send(ws, { t: 'lobby', lobby: lobbyView(s) });
        return;
      }
      this.bind(ws, role);
      this.broadcast();
      return;
    }

    if (msg.t === 'join') {
      if (!['team1', 'team2', 'dj'].includes(msg.role) || this.roleFor(ws)) return;
      const token = newToken();
      try { join(s, msg.role, typeof msg.name === 'string' ? msg.name : undefined, token); }
      catch (e) {
        if (!(e instanceof GameError)) throw e;
        this.send(ws, { t: 'error', code: 'taken', error: e.message });
        return;
      }
      await this.save();
      this.send(ws, { t: 'joined', token, role: msg.role });
      this.bind(ws, msg.role);
      this.broadcast();
      return;
    }

    if (msg.t === 'act' && msg.act && typeof msg.act === 'object') {
      const role = this.roleFor(ws);
      if (!role) { this.send(ws, { t: 'ack', rid: msg.rid, error: 'Sessão não reconhecida.' }); return; }
      const error = await this.act(role, msg.act);
      this.send(ws, { t: 'ack', rid: msg.rid, error });
      this.broadcast();
    }
  }

  private async act(role: Role, act: Action): Promise<string | undefined> {
    const s = this.state!;
    // Trabalha numa cópia: se algo falhar no meio, o estado bom continua valendo.
    const next = structuredClone(s);
    let fx: Effect[];
    try {
      if (act.a === 'start' && (!this.online().has('team1') || !this.online().has('team2'))) {
        throw new GameError('Os dois times precisam estar conectados.');
      }
      const cards: Card[] = [];
      const need = role === 'host' && s.winner === null ? cardsNeeded(act) : 0;
      while (cards.length < need) cards.push(await this.draw(next, cards.map((c) => c.id)));
      fx = apply(next, role, act, { now: Date.now(), cards, newId: () => crypto.randomUUID() });
    } catch (e) {
      if (e instanceof GameError) return e.message;
      console.error('act', act.a, e);
      return 'Não foi possível concluir. Tente de novo.';
    }
    this.state = next;
    await this.save();
    for (const f of fx) await this.effect(next, f);
    return undefined;
  }

  /**
   * Sorteia fora das cartas desta partida e das NO_REPEAT_MATCHES anteriores do host, em
   * qualquer sala. Se faltarem cartas (partidas longuíssimas), libera primeiro as mais antigas.
   */
  private async draw(s: State, taken: string[] = []): Promise<Card> {
    const query = (exclude: string[], matches: number) => this.env.DB.prepare(
      `SELECT id, number, title, artist, year, genre, spotify_url AS spotifyUrl, spotify_uri AS spotifyUri
       FROM cards WHERE active = 1
         AND id NOT IN (SELECT value FROM json_each(?1))
         AND id NOT IN (SELECT card_id FROM card_plays WHERE match_id IN (
           SELECT match_id FROM card_plays WHERE host_id = ?2 AND match_id <> ?3
           GROUP BY match_id ORDER BY MAX(played_at) DESC LIMIT ?4))
       ORDER BY RANDOM() LIMIT 1`,
    ).bind(JSON.stringify([...exclude, ...taken]), s.hostId, s.matchId ?? '', matches).first<Card>();
    for (let n = NO_REPEAT_MATCHES; n >= 0; n--) {
      const card = await query(s.usedIds, n);
      if (card) return card;
    }
    // Baralho inteiro visto nesta partida: devolve as descartadas, menos as que estão na mesa.
    s.usedIds = [...s.teams[1].timeline, ...s.teams[2].timeline].map((c) => c.id);
    if (s.round) s.usedIds.push(s.round.card.id);
    const card = await query(s.usedIds, 0);
    if (!card) throw new GameError('O banco não tem cartas. Rode o script de seed.');
    return card;
  }

  private async effect(s: State, f: Effect) {
    const run = (q: D1PreparedStatement) =>
      this.ctx.waitUntil(q.run().catch((e) => console.error('historico D1', e)));
    const db = this.env.DB;
    switch (f.e) {
      case 'matchStarted':
        run(db.prepare('INSERT INTO matches (id, room_code, team1_name, team2_name, started_at) VALUES (?,?,?,?,?)')
          .bind(s.matchId, s.code, s.teams[1].name, s.teams[2].name, s.startedAt));
        break;
      case 'cardDrawn':
        // Aguarda a gravação: o próximo sorteio depende dela.
        await db.prepare('INSERT OR REPLACE INTO card_plays (host_id, match_id, card_id, played_at) VALUES (?,?,?,?)')
          .bind(s.hostId, s.matchId, f.cardId, Date.now()).run().catch((e) => console.error('card_plays D1', e));
        break;
      case 'roundDone':
        run(db.prepare('INSERT OR REPLACE INTO match_rounds (match_id, round_no, team, card_id, correct, coin, bet, outcome, played_at) VALUES (?,?,?,?,?,?,?,?,?)')
          .bind(s.matchId, f.entry.n, f.entry.team, f.entry.card.id, +f.entry.correct, +f.entry.coin, +f.entry.bet, f.entry.outcome, Date.now()));
        break;
      case 'matchEnded':
        run(db.prepare('UPDATE matches SET ended_at=?, end_reason=?, winner=?, team1_cards=?, team2_cards=?, team1_coins=?, team2_coins=? WHERE id=?')
          .bind(Date.now(), s.endReason, s.winner, s.teams[1].timeline.length, s.teams[2].timeline.length, s.teams[1].coins, s.teams[2].coins, s.matchId));
        break;
      case 'freed':
        for (const w of this.sockets(f.role)) this.unbind(w, f.role);
        break;
    }
  }

  // ───────── conexões ─────────

  private roleFor(ws: WebSocket): Role | null {
    return (ws.deserializeAttachment() as Attachment | null)?.role ?? null;
  }
  private sockets(role: Role) {
    return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN && this.roleFor(w) === role);
  }
  private online(): Set<Role> {
    const set = new Set<Role>();
    for (const w of this.ctx.getWebSockets()) {
      const r = w.readyState === WebSocket.OPEN && this.roleFor(w);
      if (r) set.add(r);
    }
    return set;
  }
  /** Um aparelho por papel: a conexão nova substitui a antiga. */
  private bind(ws: WebSocket, role: Role) {
    for (const w of this.sockets(role)) {
      if (w === ws) continue;
      w.serializeAttachment({ role: null } satisfies Attachment);
      w.close(4001, 'Sessão aberta em outra aba');
    }
    ws.serializeAttachment({ role } satisfies Attachment);
  }
  private unbind(ws: WebSocket, _role: JoinRole) {
    ws.serializeAttachment({ role: null } satisfies Attachment);
    this.send(ws, { t: 'error', code: 'bad_token', error: 'Sua vaga foi liberada pelo host.' });
  }
  private dropped(ws: WebSocket) {
    const had = this.roleFor(ws);
    ws.serializeAttachment({ role: null } satisfies Attachment);
    try { ws.close(); } catch { /* já fechado */ }
    if (had) this.broadcast();
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    try { ws.send(JSON.stringify(msg)); } catch { /* fechando */ }
  }
  private broadcast() {
    const s = this.state;
    if (!s) return;
    const online = this.online();
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const role = this.roleFor(ws);
      this.send(ws, role ? { t: 'state', state: viewFor(s, role, online, now) } : { t: 'lobby', lobby: lobbyView(s) });
    }
  }

  private async save() {
    await this.ctx.storage.put('state', this.state);
    const now = Date.now();
    if (this.alarmAt < now + TTL_MS - 3600_000) {
      this.alarmAt = now + TTL_MS;
      await this.ctx.storage.setAlarm(this.alarmAt);
    }
  }
}
