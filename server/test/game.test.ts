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

/** Espera a etapa de troca e o HOST começa as perguntas. */
async function begin(host: Client) {
  await host.until((s) => s.phase === 'review');
  assert.ok((await host.emit('host:beginTurns')).ok);
}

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
        s.phase === 'showcase' ||
        s.phase === 'finished' ||
        (s.phase === 'review' && s.swap?.playerId === s.youId && s.swap.stage === 'reveal') ||
        me?.finished ||
        (s.phase === 'turn' && s.turn?.playerId === s.youId && s.turn.stage === 'reveal');
      assert.ok(authorized, `${c.label} recebeu o próprio personagem sem autorização (${s.phase}/${s.turn?.stage})`);
    }
  }
}

test('partida completa com 3 jogadores: ordem, apresentação, revelação, respostas em rodízio, acertos e classificação', async () => {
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

  // Apresentação geral: cada celular mostra o PRÓPRIO personagem (na testa); nada dos outros
  const show = await Promise.all(all.map((x) => x.until((s) => s.phase === 'showcase')));
  for (const s of show) {
    assert.ok(s.own, 'celular mostra o próprio personagem na apresentação');
    assert.equal(s.own!.category, 'games');
    assert.deepEqual(s.visible, {}, 'a tela não mostra personagens dos outros');
  }
  const chars = Object.fromEntries(all.map((x, i) => [x.session!.playerId, show[i].own!.name]));
  assert.equal(new Set(Object.values(chars)).size, 3, 'personagens não se repetem');

  // Etapa de troca: depois das conferências gerais
  const review = await Promise.all(all.map((x) => x.until((s) => s.phase === 'review')));
  for (const s of review) {
    assert.equal(s.own, null, 'na etapa de troca ninguém vê o próprio personagem');
    assert.deepEqual(s.visible, {}, 'nem o dos outros na tela');
  }
  const bId = b.session!.playerId;
  assert.equal((await b.emit('host:beginTurns')).ok, false, 'só o HOST começa as perguntas');
  assert.ok((await b.emit('review:swap')).ok, 'o próprio jogador troca no seu celular');
  assert.equal((await c.emit('review:swap')).ok, false, 'uma troca por vez');
  assert.equal((await host.emit('host:beginTurns')).ok, false, 'espera a troca terminar');
  const sw = await b.until((s) => s.swap?.stage === 'reveal');
  assert.ok(sw.own && sw.own.name !== chars[bId], 'novo personagem aparece na testa de quem trocou');
  assert.ok(!Object.values(chars).includes(sw.own!.name), 'sem repetir personagens');
  assert.equal(host.state!.own, null);
  assert.deepEqual(host.state!.visible, {}, 'outros leem na testa, não na própria tela');
  chars[bId] = sw.own!.name;
  const done = await b.until((s) => s.phase === 'review' && s.swap === null);
  assert.equal(done.own, null, 'depois da troca o nome some');
  assert.equal(done.players.find((p) => p.id === bId)!.swaps, 1);
  assert.ok((await host.emit('host:beginTurns')).ok);

  // Turno 1 = primeiro da ordem (c)
  const t1 = await c.until((s) => s.phase === 'turn');
  assert.equal(t1.turn!.playerId, order[0]);
  assert.equal(t1.turn!.stage, 'intro');
  assert.equal(t1.own, null, 'após a apresentação o próprio personagem some');
  const hostView = await host.until((s) => s.phase === 'turn');
  assert.deepEqual(hostView.visible, {}, 'o personagem da vez não aparece no celular dos outros');
  assert.equal(hostView.own, null);
  assert.deepEqual(c.state!.visible, {}, 'o jogador da vez não vê nada');

  // Fora do turno ninguém revela/avança/responde
  assert.equal((await host.emit('turn:reveal')).ok, false);
  assert.equal((await b.emit('turn:guessed')).ok, false);
  assert.equal((await b.emit('turn:answer', { answer: 'yes' })).ok, false);
  // ACERTEI / resposta antes de revelar não é permitido
  assert.equal((await c.emit('turn:guessed')).ok, false);
  assert.equal((await c.emit('turn:answer', { answer: 'yes' })).ok, false);

  // REVELAR: countdown → reveal (só para c) → play
  assert.ok((await c.emit('turn:reveal')).ok);
  assert.equal((await c.emit('turn:reveal')).ok, false, 'clique duplo rejeitado');
  await c.until((s) => s.turn?.stage === 'countdown' && s.own === null);
  const rev = await c.until((s) => s.turn?.stage === 'reveal');
  assert.equal(rev.own?.name, chars[order[0]], 'c vê o próprio personagem durante a revelação');
  const revEnd = rev.turn!.stageEndsAt! - rev.serverNow;
  assert.ok(Math.abs(revEnd - 5000 * SCALE) < 50, 'revelação dura 5 s');
  assert.equal(host.state!.own, null, 'revelação não aparece nos outros celulares');
  await c.until((s) => s.turn?.stage === 'play' && s.own === null);

  // CONFERIR
  assert.ok((await c.emit('turn:check')).ok);
  await c.until((s) => s.turn?.stage === 'reveal' && !!s.own);
  await c.until((s) => s.turn?.stage === 'play' && !s.own);

  // c marca a resposta (SIM) → vez passa para o próximo da ordem (host)
  assert.equal((await c.emit('turn:answer', { answer: 'talvez' })).ok, false, 'resposta inválida');
  assert.ok((await c.emit('turn:answer', { answer: 'yes' })).ok);
  assert.equal((await c.emit('turn:answer', { answer: 'yes' })).ok, false, 'clique duplo não pula duas vezes');
  const t2 = await b.until((s) => s.turn?.turnNumber === 2);
  assert.equal(t2.turn!.playerId, order[1]);
  assert.equal(t2.turn!.stage, 'intro');
  assert.deepEqual(t2.lastAnswer && [t2.lastAnswer.playerId, t2.lastAnswer.answer], [order[0], 'yes'], 'todos veem a resposta anterior');

  // host responde NÃO → b ; b responde SIM → volta para c (rodízio)
  /** 1ª rodada do jogador: REVELAR obrigatório. Da 2ª em diante: já começa na pergunta. */
  const play = async (x: Client) => {
    const s0 = await x.until((s) => s.turn?.playerId === x.session!.playerId && (s.turn.stage === 'intro' || s.turn.stage === 'play'));
    if (s0.turn!.round === 1) {
      assert.equal(s0.turn!.stage, 'intro', '1ª rodada começa no REVELAR');
      assert.ok((await x.emit('turn:reveal')).ok);
      await x.until((s) => s.turn?.stage === 'play');
    } else {
      assert.equal(s0.turn!.stage, 'play', 'da 2ª rodada em diante começa direto na pergunta');
      assert.equal((await x.emit('turn:reveal')).ok, false, 'REVELAR não existe mais nessa vez');
    }
  };
  await play(host);
  assert.ok((await host.emit('turn:answer', { answer: 'no' })).ok);
  await play(b);
  assert.ok((await b.emit('turn:answer', { answer: 'yes' })).ok);
  const back = await c.until((s) => s.turn?.turnNumber === 4);
  assert.equal(back.turn!.playerId, order[0], 'depois do último, volta para o primeiro');
  assert.equal(back.turn!.round, 2);
  assert.equal(back.turn!.stage, 'play', '2ª rodada: sem REVELAR obrigatório');
  assert.equal(back.own, null, 'e sem mostrar o personagem');

  // c acerta → sai do rodízio; host acerta; b fica sozinho e joga até acertar
  await play(c);
  assert.ok((await c.emit('turn:guessed')).ok);
  const afterC = await host.until((s) => s.turn?.turnNumber === 5);
  assert.equal(afterC.turn!.playerId, order[1]);
  assert.ok(c.state!.own, 'quem acertou vê o próprio personagem');
  assert.ok(order[0] in afterC.visible, 'todos veem o personagem de quem acertou');
  await play(host);
  assert.ok((await host.emit('turn:guessed')).ok);
  await play(b);
  assert.ok((await b.emit('turn:answer', { answer: 'no' })).ok);
  const again = await b.until((s) => s.turn?.turnNumber === 7);
  assert.equal(again.turn!.playerId, order[2], 'sobrou um jogador: a vez continua com ele');
  await play(b);
  assert.ok((await b.emit('turn:guessed')).ok);

  const fin = await Promise.all(all.map((x) => x.until((s) => s.phase === 'finished')));
  const r = fin[0].results!;
  assert.deepEqual(r.map((x) => x.playerId), order, 'classificação segue a ordem de acerto');
  assert.deepEqual(r.map((x) => x.position), [1, 2, 3]);
  assert.ok(r.every((x) => x.turnMs > 0 && x.character.name));
  assert.deepEqual(r.map((x) => x.questions), [1, 1, 2], 'perguntas contadas por jogador');
  assert.equal(r[0].checks, 1);

  all.forEach(assertNoLeak);

  // Jogar novamente: mantém jogadores, novos personagens
  assert.equal((await b.emit('host:playAgain')).ok, false);
  assert.ok((await host.emit('host:playAgain')).ok);
  await b.until((s) => s.phase === 'lobby' && s.players.length === 3 && s.results === null);
  assert.ok((await host.emit('host:start')).ok);
  const show2 = await Promise.all(all.map((x) => x.until((s) => s.phase === 'showcase' && s.matchNumber === 2)));
  const first = new Set(r.map((x) => x.character.name));
  assert.ok(show2.every((s) => !first.has(s.own!.name)), 'nova partida sorteia personagens novos');

  all.forEach((x) => x.close());
});

test('reconexão recupera a sessão e o estado; HOST desconectado é aguardado', async () => {
  const { host, others, code } = await setupRoom(2);
  const [b] = others;
  assert.ok((await host.emit('host:start')).ok);
  await begin(host);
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

  await begin(host);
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
