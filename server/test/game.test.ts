/**
 * Testes de integração: servidor real + vários clientes WebSocket reais.
 * Executar com TIME_SCALE pequeno (npm test) para acelerar os cronômetros.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { createGameServer } from '../src/app.js';
import type { Ack, RoomView, SessionInfo, WireOut } from '../../shared/protocol.js';

const SCALE = Number(process.env.TIME_SCALE || 1);
let server: ReturnType<typeof createGameServer>;
let url = '';

before(async () => {
  process.env.STATIC_DIR = '/nonexistent';
  server = createGameServer();
  await new Promise<void>((r) => server.http.listen(0, r));
  url = `http://localhost:${(server.http.address() as AddressInfo).port}`;
});
const openClients = new Set<{ close(): void }>();
after(async () => {
  openClients.forEach((c) => c.close());
  await server.close();
});

class Client {
  ws: WebSocket | null = null;
  code = '';
  state: RoomView | null = null;
  history: RoomView[] = [];
  session: SessionInfo | null = null;
  kicked = false;
  private seq = 0;
  private waiting = new Map<number, (a: Ack) => void>();
  constructor(public label: string) {
    openClients.add(this);
  }
  /** Abre o WebSocket da sala (como o navegador faz em /ws/CODIGO). */
  private async connect(code: string) {
    code = code.toUpperCase();
    if (this.ws && this.code === code && this.ws.readyState === WebSocket.OPEN) return;
    this.ws?.close();
    this.code = code;
    const ws = new WebSocket(`${url.replace('http', 'ws')}/ws/${code}`);
    this.ws = ws;
    ws.on('message', (d) => {
      const m = JSON.parse(String(d)) as WireOut;
      if ('a' in m) this.waiting.get(m.a)?.(m.r);
      else if (m.e === 'state') {
        this.state = m.p;
        this.history.push(m.p);
      } else if (m.e === 'kicked') this.kicked = true;
    });
    await new Promise<void>((res, rej) => {
      ws.once('open', () => res());
      ws.once('error', rej);
    });
  }
  async emit<T = unknown>(ev: string, payload?: unknown): Promise<Ack<T>> {
    const p = payload as { code?: string } | undefined;
    if (ev === 'room:create') {
      const r = await fetch(`${url}/api/rooms`, { method: 'POST' });
      await this.connect(((await r.json()) as { code: string }).code);
    } else if ((ev === 'room:join' || ev === 'room:resume') && p?.code) {
      await this.connect(p.code);
    }
    if (!this.ws) throw new Error('sem conexão');
    const i = ++this.seq;
    return new Promise((resolve) => {
      this.waiting.set(i, resolve as (a: Ack) => void);
      this.ws!.send(JSON.stringify({ i, e: ev, p: payload }));
    });
  }
  async until(pred: (s: RoomView) => boolean, timeout = 4000): Promise<RoomView> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (this.state && pred(this.state)) return this.state;
      await sleep(5);
    }
    throw new Error(`${this.label}: condição não atingida. Estado: ${JSON.stringify(this.state?.phase)} ${JSON.stringify(this.state?.turn)}`);
  }
  close() {
    this.ws?.close();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function setupRoom(n: number) {
  const host = new Client('host');
  const created = await host.emit<SessionInfo>('room:create', { name: 'Ana' });
  assert.ok(created.ok, created.error);
  host.session = created.data!;
  const others: Client[] = [];
  for (let i = 1; i < n; i++) {
    const c = new Client(`p${i}`);
    const j = await c.emit<SessionInfo>('room:join', { code: created.data!.code.toLowerCase(), name: `Jogador ${i}` });
    assert.ok(j.ok, j.error);
    c.session = j.data!;
    others.push(c);
  }
  await host.until((s) => s.players.length === n && s.players.every((p) => p.connected));
  return { host, others, all: [host, ...others], code: created.data!.code };
}

/** Garante que ninguém recebeu o próprio personagem fora da hora certa. */
function assertNoLeak(c: Client) {
  for (const s of c.history) {
    assert.ok(!(s.youId in s.visible), `${c.label} viu o próprio personagem em "visible"`);
    if (s.own) {
      const me = s.players.find((p) => p.id === s.youId);
      const authorized =
        s.phase === 'finished' ||
        me?.finished ||
        (s.phase === 'turn' && s.turn?.playerId === s.youId && s.turn.stage === 'reveal');
      assert.ok(authorized, `${c.label} recebeu o próprio personagem sem autorização (${s.phase}/${s.turn?.stage})`);
    }
  }
}

test('partida completa com 3 jogadores: ordem, apresentação, revelação, perguntas, acertos e classificação', async () => {
  const { host, others, all } = await setupRoom(3);
  const [b, c] = others;
  const ids = host.state!.players.map((p) => p.id);

  // Não-host não pode iniciar nem reordenar
  assert.equal((await b.emit('host:start')).ok, false);
  assert.equal((await b.emit('host:reorder', { order: ids })).ok, false);

  // HOST renomeia e reorganiza: Jogador 2, Ana, Jogador 1
  assert.ok((await host.emit('host:rename', { playerId: b.session!.playerId, name: 'Bia' })).ok);
  const order = [c.session!.playerId, host.session!.playerId, b.session!.playerId];
  assert.ok((await host.emit('host:reorder', { order })).ok);
  await b.until((s) => s.players[0].id === order[0] && s.players[2].name === 'Bia');

  // Categoria única para checar o sorteio
  assert.ok((await host.emit('host:settings', { categories: ['games'] })).ok);

  // Início sincronizado
  assert.ok((await host.emit('host:start')).ok);
  const prep = await Promise.all(all.map((x) => x.until((s) => s.phase === 'prepare')));
  const ends = new Set(prep.map((s) => s.phaseEndsAt));
  assert.equal(ends.size, 1, 'todos devem receber o mesmo fim de contagem');
  for (const s of prep) assert.deepEqual(s.visible, {}, 'nada é revelado na preparação');

  // Apresentação geral: cada um vê os outros 2, nunca o próprio
  const show = await Promise.all(all.map((x) => x.until((s) => s.phase === 'showcase')));
  for (const s of show) {
    assert.equal(Object.keys(s.visible).length, 2);
    assert.ok(!(s.youId in s.visible));
    assert.equal(s.own, null);
    assert.ok(Object.values(s.visible).every((ch) => ch.category === 'games'));
  }
  const allChars = new Set(show.flatMap((s) => Object.values(s.visible).map((x) => x.name)));
  assert.equal(allChars.size, 3, 'personagens não se repetem');

  // Turno 1 = primeiro da ordem (c)
  const t1 = await c.until((s) => s.phase === 'turn');
  assert.equal(t1.turn!.playerId, order[0]);
  assert.equal(t1.turn!.stage, 'intro');
  // Depois da apresentação, os personagens somem (só o da vez fica visível aos outros)
  const hostView = await host.until((s) => s.phase === 'turn');
  assert.deepEqual(Object.keys(hostView.visible), [order[0]]);
  const cView = c.state!;
  assert.deepEqual(cView.visible, {}, 'o jogador da vez não vê nada');

  // Fora do turno ninguém revela/avança
  assert.equal((await host.emit('turn:reveal')).ok, false);
  assert.equal((await b.emit('turn:guessed')).ok, false);
  // ACERTEI antes de revelar não é permitido
  assert.equal((await c.emit('turn:guessed')).ok, false);

  // REVELAR: countdown → reveal (só para c) → play
  assert.ok((await c.emit('turn:reveal')).ok);
  assert.equal((await c.emit('turn:reveal')).ok, false, 'clique duplo rejeitado');
  await c.until((s) => s.turn?.stage === 'countdown' && s.own === null);
  const rev = await c.until((s) => s.turn?.stage === 'reveal');
  assert.ok(rev.own, 'c vê o próprio personagem durante a revelação');
  const revEnd = rev.turn!.stageEndsAt! - rev.serverNow;
  assert.ok(Math.abs(revEnd - 5000 * SCALE) < 50, 'revelação dura 5 s');
  assert.equal(host.state!.own, null, 'revelação não aparece nos outros celulares');
  const playing = await c.until((s) => s.turn?.stage === 'play');
  assert.equal(playing.own, null, 'personagem escondido após 5 s');

  // Pergunta: c pergunta, não pode responder; outros respondem
  assert.ok((await c.emit('turn:ask')).ok);
  const q = (await host.until((s) => !!s.turn?.question)).turn!.question!;
  assert.equal((await c.emit('turn:answer', { questionId: q.id, answer: 'yes' })).ok, false);
  assert.ok((await host.emit('turn:answer', { questionId: q.id, answer: 'yes' })).ok);
  assert.ok((await b.emit('turn:answer', { questionId: q.id, answer: 'no' })).ok);
  assert.ok((await b.emit('turn:answer', { questionId: q.id, answer: 'yes' })).ok, 'pode mudar a resposta');
  const answered = await c.until(
    (s) => s.turn?.question?.answers.length === 2 && s.turn.question.answers.every((a) => a.answer === 'yes'),
  );
  assert.equal(answered.turn!.question!.expected, 2);
  assert.equal((await c.emit('turn:ask')).ok, false, 'pergunta duplicada imediata é bloqueada');

  // CONFERIR
  assert.ok((await c.emit('turn:check')).ok);
  await c.until((s) => s.turn?.stage === 'reveal' && !!s.own);
  await c.until((s) => s.turn?.stage === 'play' && !s.own);

  // ACERTEI → próximo da ordem (host)
  assert.ok((await c.emit('turn:guessed')).ok);
  const t2 = await host.until((s) => s.turn?.turnNumber === 2);
  assert.equal(t2.turn!.playerId, order[1]);
  assert.equal(t2.turn!.stage, 'intro');
  // c acertou: agora c vê o próprio personagem e todos veem o de c
  assert.ok(c.state!.own);
  assert.ok(order[0] in t2.visible);

  for (const player of [host, b]) {
    await player.until((s) => s.turn?.playerId === player.session!.playerId);
    assert.ok((await player.emit('turn:reveal')).ok);
    await player.until((s) => s.turn?.stage === 'play');
    assert.ok((await player.emit('turn:guessed')).ok);
  }

  const fin = await Promise.all(all.map((x) => x.until((s) => s.phase === 'finished')));
  const r = fin[0].results!;
  assert.deepEqual(
    r.map((x) => x.playerId),
    order,
    'classificação segue a ordem de conclusão',
  );
  assert.deepEqual(r.map((x) => x.position), [1, 2, 3]);
  assert.ok(r.every((x) => x.turnMs > 0 && x.character.name));
  assert.equal(r[0].questions, 1);
  assert.equal(r[0].checks, 1);

  all.forEach(assertNoLeak);

  // Jogar novamente: mantém jogadores, novos personagens
  assert.equal((await b.emit('host:playAgain')).ok, false);
  assert.ok((await host.emit('host:playAgain')).ok);
  await b.until((s) => s.phase === 'lobby' && s.players.length === 3 && s.results === null);
  assert.ok((await host.emit('host:start')).ok);
  const show2 = await host.until((s) => s.phase === 'showcase');
  const names2 = Object.values(show2.visible).map((x) => x.name);
  const first = new Set(r.map((x) => x.character.name));
  assert.ok(names2.every((n) => !first.has(n)), 'nova partida sorteia personagens novos');

  all.forEach((x) => x.close());
});

test('reconexão recupera a sessão e o estado; HOST desconectado é aguardado', async () => {
  const { host, others, code } = await setupRoom(2);
  const [b] = others;
  assert.ok((await host.emit('host:start')).ok);
  await b.until((s) => s.phase === 'turn');

  // b cai e volta com o token salvo
  const session = b.session!;
  b.close();
  await host.until((s) => s.players.some((p) => p.id === session.playerId && !p.connected));
  const b2 = new Client('b2');
  const bad = await b2.emit('room:resume', { ...session, token: 'errado' });
  assert.equal(bad.ok, false);
  const res = await b2.emit<SessionInfo>('room:resume', session);
  assert.ok(res.ok, res.error);
  const s = await b2.until((x) => x.phase === 'turn');
  assert.equal(s.code, code);
  assert.equal(s.turn!.playerId, host.session!.playerId);

  // Host cai: sala marca ausência e aguarda; ao voltar, segue HOST
  host.close();
  await b2.until((x) => x.hostAwaySince !== null);
  const h2 = new Client('h2');
  assert.ok((await h2.emit('room:resume', host.session)).ok);
  await b2.until((x) => x.hostAwaySince === null && x.hostId === host.session!.playerId);

  // Revelação em andamento sobrevive à reconexão do próprio jogador
  assert.ok((await h2.emit('turn:reveal')).ok);
  await h2.until((x) => x.turn?.stage === 'reveal');
  h2.close();
  const h3 = new Client('h3');
  assert.ok((await h3.emit('room:resume', host.session)).ok);
  const after = await h3.until((x) => x.phase === 'turn');
  assert.ok(after.turn!.stage === 'reveal' ? !!after.own : after.own === null);

  b2.close();
  h3.close();
});

test('entrada após o início só com autorização; remover jogador da vez passa o turno', async () => {
  const { host, others, code } = await setupRoom(3);
  assert.ok((await host.emit('host:start')).ok);
  await host.until((s) => s.phase === 'prepare');

  const late = new Client('late');
  const denied = await late.emit('room:join', { code, name: 'Atrasado' });
  assert.equal(denied.ok, false);

  assert.ok((await host.emit('host:settings', { allowLateJoin: true })).ok);
  const ok = await late.emit<SessionInfo>('room:join', { code, name: 'Atrasado' });
  assert.ok(ok.ok, ok.error);
  const st = await host.until((s) => s.players.length === 4);
  assert.equal(st.players[3].name, 'Atrasado');

  const t = await host.until((s) => s.phase === 'turn');
  assert.equal(t.turn!.playerId, host.session!.playerId);
  // HOST não pode se remover; remove o próximo jogador
  assert.equal((await host.emit('host:kick', { playerId: host.session!.playerId })).ok, false);
  assert.ok((await host.emit('host:kick', { playerId: others[0].session!.playerId })).ok);
  await others[0].until(() => others[0].kicked);
  const after = await host.until((s) => s.players.length === 3);
  assert.ok(!after.players.some((p) => p.id === others[0].session!.playerId));

  [host, ...others, late].forEach((x) => x.close());
});

test('validações: sala inexistente, nome vazio, mínimo de jogadores', async () => {
  const a = new Client('a');
  assert.equal((await a.emit('room:join', { code: 'ZZZZZ', name: 'X' })).ok, false);
  assert.equal((await a.emit('room:create', { name: '   ' })).ok, false);
  const r = await a.emit<SessionInfo>('room:create', { name: 'Solo' });
  assert.ok(r.ok);
  const start = await a.emit('host:start');
  assert.equal(start.ok, false);
  assert.match(start.error!, /pelo menos 2/);
  a.close();
});

test('HOST que não volta tem a função transferida ao próximo jogador conectado', async () => {
  const { host, others } = await setupRoom(3);
  const [b] = others;
  host.close();
  await b.until((s) => s.hostAwaySince !== null);
  const s = await b.until((x) => x.hostId === b.session!.playerId, 5000);
  assert.equal(s.hostAwaySince, null);
  assert.ok((await b.emit('host:start')).ok, 'novo HOST consegue iniciar');
  others.forEach((x) => x.close());
});
