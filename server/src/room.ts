import {
  DURATIONS,
  LIMITS,
  type Answer,
  type LastAnswer,
  type Character,
  type Phase,
  type PublicPlayer,
  type ResultRow,
  type RoomView,
  type SwapView,
  type Settings,
  type TurnStage,
} from '../../shared/protocol.js';
import { CharacterBank, shuffle } from './characters.js';

// Web Crypto: disponível no Node 20+ e no Cloudflare Workers
const randomUUID = () => crypto.randomUUID();
const randomToken = () => {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
};
type Timer = ReturnType<typeof setTimeout>;
const unref = (t: Timer) => (t as unknown as { unref?: () => void }).unref?.();

/** Multiplicador de tempo (apenas para testes automatizados). */
const env = (k: string) => (typeof process !== 'undefined' ? process.env?.[k] : undefined);
let TIME_SCALE = Number(env('TIME_SCALE') || 1);
let HOST_GRACE_MS = Number(env('HOST_GRACE_MS') || 30_000);

/** Ajustes de tempo vindos de variáveis do Worker (apenas para testes automatizados). */
export function configureTiming(opts: { timeScale?: unknown; hostGraceMs?: unknown }) {
  const ts = Number(opts.timeScale);
  const hg = Number(opts.hostGraceMs);
  if (ts > 0) TIME_SCALE = ts;
  if (hg > 0) HOST_GRACE_MS = hg;
}

export const dur = (ms: number) => Math.max(1, Math.round(ms * TIME_SCALE));

export class GameError extends Error {}
function fail(msg: string): never {
  throw new GameError(msg);
}

export interface Player {
  id: string;
  token: string;
  name: string;
  socketId: string | null;
  connected: boolean;
  lastSeen: number;
  character: Character | null;
  finished: boolean;
  finishPosition: number | null;
  turnMs: number | null;
  questions: number;
  checks: number;
  /** quantas vezes já foi a vez dele nesta partida */
  turnsTaken: number;
  swaps: number;
}

interface Turn {
  playerId: string;
  stage: TurnStage;
  stageEndsAt: number | null;
  startedAt: number;
  turnNumber: number;
  checks: number;
  round: number;
}

export interface RoomHooks {
  changed(room: Room): void;
  finished(room: Room): void;
}

export class Room {
  readonly code: string;
  readonly createdAt = Date.now();
  players = new Map<string, Player>();
  order: string[] = [];
  hostId = '';
  hostAwaySince: number | null = null;
  phase: Phase = 'lobby';
  phaseEndsAt: number | null = null;
  turn: Turn | null = null;
  swap: SwapView | null = null;
  results: ResultRow[] | null = null;
  lastAnswer: LastAnswer | null = null;
  matchNumber = 0;
  settings: Settings;
  emptySince: number | null = null;

  private usedCharacters = new Set<string>();
  private timer: Timer | null = null;
  private hostTimer: Timer | null = null;
  private turnCounter = 0;

  constructor(
    code: string,
    private bank: CharacterBank,
    private hooks: RoomHooks,
  ) {
    this.code = code;
    this.settings = {
      categories: bank.categories.map((c) => c.id),
      allowLateJoin: false,
    };
  }

  // ------------------------------------------------------------------ jogadores

  get inGame() {
    return this.phase === 'prepare' || this.phase === 'showcase' || this.phase === 'review' || this.phase === 'turn';
  }

  addPlayer(rawName: string): Player {
    const name = this.uniqueName(cleanName(rawName));
    if (this.players.size >= LIMITS.maxPlayers) fail('A sala está cheia.');
    if (this.inGame && !this.settings.allowLateJoin) {
      fail('A partida já começou. Peça ao HOST para liberar a entrada durante a partida.');
    }
    const p: Player = {
      id: randomUUID(),
      token: randomToken(),
      name,
      socketId: null,
      connected: false,
      lastSeen: Date.now(),
      character: null,
      finished: false,
      finishPosition: null,
      turnMs: null,
      questions: 0,
      checks: 0,
      turnsTaken: 0,
      swaps: 0,
    };
    if (this.inGame) {
      // Entrada autorizada no meio da partida: recebe personagem exclusivo e vai para o fim da fila.
      const taken = new Set([...this.players.values()].map((x) => x.character?.name).filter(Boolean) as string[]);
      const avoid = new Set([...this.usedCharacters, ...taken]);
      const [c] = this.bank
        .draw(this.players.size + 1, this.settings.categories, avoid)
        .filter((x) => !taken.has(x.name));
      if (!c) fail('Não há personagens suficientes nas categorias escolhidas.');
      p.character = c;
    }
    this.players.set(p.id, p);
    this.order.push(p.id);
    if (!this.hostId) this.hostId = p.id;
    this.touch();
    return p;
  }

  attach(playerId: string, socketId: string) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.socketId = socketId;
    p.connected = true;
    p.lastSeen = Date.now();
    this.emptySince = null;
    if (playerId === this.hostId && this.hostAwaySince !== null) {
      this.hostAwaySince = null;
      this.clearHostTimer();
    }
    this.touch();
  }

  detach(playerId: string, socketId: string) {
    const p = this.players.get(playerId);
    if (!p || p.socketId !== socketId) return; // outra aba já assumiu a sessão
    p.socketId = null;
    p.connected = false;
    p.lastSeen = Date.now();
    if (playerId === this.hostId) {
      // A sala aguarda o HOST por alguns segundos; depois transfere a função.
      this.hostAwaySince = Date.now();
      this.clearHostTimer();
      this.hostTimer = setTimeout(() => this.transferHostIfAway(), HOST_GRACE_MS);
      unref(this.hostTimer);
    }
    if (![...this.players.values()].some((x) => x.connected)) this.emptySince = Date.now();
    this.touch();
  }

  private transferHostIfAway() {
    const host = this.players.get(this.hostId);
    if (host?.connected) return;
    const next = this.order.map((id) => this.players.get(id)!).find((p) => p.connected);
    if (next) {
      this.hostId = next.id;
      this.hostAwaySince = null;
      this.touch();
    }
  }

  removePlayer(playerId: string) {
    const p = this.players.get(playerId);
    if (!p) fail('Jogador não encontrado.');
    const wasCurrent = this.phase === 'turn' && this.turn?.playerId === playerId;
    const idx = this.order.indexOf(playerId);
    this.players.delete(playerId);
    this.order = this.order.filter((id) => id !== playerId);
    if (this.hostId === playerId) {
      this.clearHostTimer();
      this.hostAwaySince = null;
      const next =
        this.order.map((id) => this.players.get(id)!).find((x) => x.connected) ??
        this.players.get(this.order[0]);
      this.hostId = next?.id ?? '';
    }
    if (this.players.size === 0) {
      this.clearTimer();
      this.emptySince = Date.now();
      return;
    }
    if (wasCurrent) this.nextTurn(idx - 1); // o próximo ocupa a posição de quem saiu
    if (this.swap?.playerId === playerId) {
      this.clearTimer();
      this.swap = null;
    }
    this.touch();
  }

  // ---------------------------------------------------------------- HOST

  requireHost(playerId: string) {
    if (playerId !== this.hostId) fail('Apenas o HOST pode fazer isso.');
  }

  rename(byId: string, targetId: string, rawName: string) {
    this.requireHost(byId);
    const p = this.players.get(targetId) ?? fail('Jogador não encontrado.');
    const name = cleanName(rawName);
    p.name = this.uniqueName(name, targetId);
    this.touch();
  }

  kick(byId: string, targetId: string) {
    this.requireHost(byId);
    if (targetId === byId) fail('O HOST não pode remover a si mesmo.');
    this.removePlayer(targetId);
  }

  reorder(byId: string, order: string[]) {
    this.requireHost(byId);
    if (this.inGame) fail('A ordem só pode ser alterada antes da partida começar.');
    const valid =
      order.length === this.order.length &&
      new Set(order).size === order.length &&
      order.every((id) => this.players.has(id));
    if (!valid) fail('Ordem inválida.');
    this.order = order.slice();
    this.touch();
  }

  shuffleOrder(byId: string) {
    this.reorder(byId, shuffle(this.order));
  }

  transferHost(byId: string, targetId: string) {
    this.requireHost(byId);
    if (!this.players.has(targetId)) fail('Jogador não encontrado.');
    this.hostId = targetId;
    this.hostAwaySince = null;
    this.clearHostTimer();
    this.touch();
  }

  updateSettings(byId: string, patch: Partial<Settings>) {
    this.requireHost(byId);
    const s = { ...this.settings };
    if (patch.categories !== undefined) {
      if (this.inGame) fail('As categorias só podem ser alteradas antes da partida.');
      const cats = [...new Set(patch.categories)].filter((c) => this.bank.isValidCategory(c));
      if (cats.length === 0) fail('Selecione pelo menos uma categoria.');
      s.categories = cats;
    }
    if (typeof patch.allowLateJoin === 'boolean') s.allowLateJoin = patch.allowLateJoin;
    this.settings = s;
    this.touch();
  }

  start(byId: string) {
    this.requireHost(byId);
    if (this.inGame) fail('A partida já está em andamento.');
    if (this.players.size < LIMITS.minPlayers) fail(`São necessários pelo menos ${LIMITS.minPlayers} jogadores.`);
    if (this.bank.poolSize(this.settings.categories) < this.players.size) {
      fail('Poucos personagens nas categorias escolhidas. Selecione mais categorias.');
    }
    const chars = this.bank.draw(this.players.size, this.settings.categories, this.usedCharacters);
    this.order.forEach((id, i) => {
      const p = this.players.get(id)!;
      Object.assign(p, {
        character: chars[i],
        finished: false,
        finishPosition: null,
        turnMs: null,
        questions: 0,
        checks: 0,
        turnsTaken: 0,
        swaps: 0,
      });
      this.usedCharacters.add(chars[i].name);
    });
    this.matchNumber++;
    this.turnCounter = 0;
    this.results = null;
    this.lastAnswer = null;
    this.turn = null;
    this.swap = null;
    this.phase = 'prepare';
    this.phaseEndsAt = Date.now() + dur(DURATIONS.prepare);
    this.schedule(dur(DURATIONS.prepare), () => {
      this.phase = 'showcase';
      this.phaseEndsAt = Date.now() + dur(DURATIONS.showcase);
      this.schedule(dur(DURATIONS.showcase), () => {
        // Fim das conferências gerais: o grupo decide se alguém precisa trocar de personagem
        this.phaseEndsAt = null;
        this.phase = 'review';
        this.touch();
      });
      this.touch();
    });
    this.touch();
  }

  playAgain(byId: string) {
    this.requireHost(byId);
    if (this.phase !== 'finished') fail('A partida ainda não terminou.');
    this.clearTimer();
    this.phase = 'lobby';
    this.turn = null;
    this.swap = null;
    this.results = null;
    this.lastAnswer = null;
    for (const p of this.players.values()) {
      Object.assign(p, { character: null, finished: false, finishPosition: null, turnMs: null, questions: 0, checks: 0, turnsTaken: 0, swaps: 0 });
    }
    this.touch();
  }

  // ---------------------------------------------------------------- troca de personagem

  /**
   * O próprio jogador toca TROCAR (o grupo disse que ele não conhece quem está na testa).
   * Sorteia um novo, sem repetir, e mostra na testa dele: 4 s de aviso + 5 s.
   */
  swapCharacter(targetId: string) {
    if (this.phase !== 'review') fail('A troca só pode ser feita antes das perguntas começarem.');
    if (this.swap) fail(`Aguarde a troca de ${this.players.get(this.swap.playerId)?.name ?? 'outro jogador'} terminar.`);
    const target = this.players.get(targetId) ?? fail('Jogador não encontrado.');
    const taken = new Set([...this.players.values()].map((x) => x.character?.name).filter(Boolean) as string[]);
    const avoid = new Set([...this.usedCharacters, ...taken]);
    const [c] = this.bank.draw(1, this.settings.categories, avoid).filter((x) => !taken.has(x.name));
    if (!c) fail('Não há mais personagens disponíveis nas categorias escolhidas.');
    target.character = c;
    target.swaps++;
    this.usedCharacters.add(c.name);
    const s: SwapView = { playerId: targetId, stage: 'countdown', stageEndsAt: Date.now() + dur(DURATIONS.swapCountdown) };
    this.swap = s;
    this.schedule(dur(DURATIONS.swapCountdown), () => {
      if (this.swap !== s) return;
      s.stage = 'reveal';
      s.stageEndsAt = Date.now() + dur(DURATIONS.reveal);
      this.schedule(dur(DURATIONS.reveal), () => {
        if (this.swap !== s) return;
        this.swap = null;
        this.touch();
      });
      this.touch();
    });
    this.touch();
  }

  /** HOST encerra a etapa de troca e começa a primeira vez. */
  beginTurns(byId: string) {
    this.requireHost(byId);
    if (this.phase !== 'review') fail('As perguntas já começaram.');
    if (this.swap) fail('Aguarde a troca em andamento terminar.');
    this.nextTurn(-1);
    this.touch();
  }

  // ---------------------------------------------------------------- turnos

  private requireTurn(playerId: string, stage?: TurnStage): Turn {
    if (this.phase !== 'turn' || !this.turn) fail('Não há turno em andamento.');
    const t = this.turn!;
    if (t.playerId !== playerId) fail('Não é a sua vez.');
    if (stage && t.stage !== stage) fail('Ação indisponível neste momento.');
    return t;
  }

  /** REVELAR (início do turno) e CONFERIR usam a mesma sequência: 5 s de aviso + 5 s de revelação. */
  private runRevealSequence(t: Turn) {
    t.stage = 'countdown';
    t.stageEndsAt = Date.now() + dur(DURATIONS.countdown);
    this.schedule(dur(DURATIONS.countdown), () => {
      if (this.turn !== t) return;
      t.stage = 'reveal';
      t.stageEndsAt = Date.now() + dur(DURATIONS.reveal);
      this.schedule(dur(DURATIONS.reveal), () => {
        if (this.turn !== t) return;
        t.stage = 'play';
        t.stageEndsAt = null;
        this.touch();
      });
      this.touch();
    });
    this.touch();
  }

  reveal(playerId: string) {
    const t = this.requireTurn(playerId, 'intro');
    this.runRevealSequence(t);
  }

  check(playerId: string) {
    const t = this.requireTurn(playerId, 'play');
    t.checks++;
    this.players.get(playerId)!.checks++;
    this.runRevealSequence(t);
  }

  /** O próprio jogador da vez marca a resposta que recebeu (SIM/NÃO) e a vez passa adiante. */
  answer(playerId: string, answer: Answer) {
    const t = this.requireTurn(playerId, 'play');
    if (answer !== 'yes' && answer !== 'no') fail('Resposta inválida.');
    const p = this.players.get(playerId)!;
    p.questions++;
    p.turnMs = (p.turnMs ?? 0) + (Date.now() - t.startedAt);
    this.lastAnswer = { playerId, name: p.name, answer, at: Date.now() };
    this.nextTurn(this.order.indexOf(playerId));
    this.touch();
  }

  guessed(playerId: string) {
    const t = this.requireTurn(playerId, 'play');
    const p = this.players.get(playerId)!;
    p.finished = true;
    p.finishPosition = [...this.players.values()].filter((x) => x.finished).length;
    p.turnMs = (p.turnMs ?? 0) + (Date.now() - t.startedAt);
    this.lastAnswer = null;
    this.nextTurn(this.order.indexOf(playerId));
    this.touch();
  }

  /** Próximo jogador que ainda não acertou, em rodízio pela ordem do HOST, depois da posição `afterIndex`. */
  private nextTurn(afterIndex: number) {
    this.clearTimer();
    const n = this.order.length;
    let nextId: string | undefined;
    for (let i = 1; i <= n; i++) {
      const id = this.order[(((afterIndex + i) % n) + n) % n];
      if (!this.players.get(id)!.finished) {
        nextId = id;
        break;
      }
    }
    if (!nextId) {
      this.finish();
      return;
    }
    this.turnCounter++;
    this.phase = 'turn';
    const next = this.players.get(nextId)!;
    next.turnsTaken++;
    // Regra: só na 1ª rodada de cada jogador é obrigatório REVELAR (celular na testa).
    // Da 2ª em diante a vez já começa na pergunta; quem esqueceu usa CONFERIR.
    this.turn = {
      playerId: nextId,
      stage: next.turnsTaken === 1 ? 'intro' : 'play',
      stageEndsAt: null,
      startedAt: Date.now(),
      turnNumber: this.turnCounter,
      checks: 0,
      round: next.turnsTaken,
    };
  }

  private finish() {
    this.clearTimer();
    this.phase = 'finished';
    this.turn = null;
    this.phaseEndsAt = null;
    this.results = [...this.players.values()]
      .filter((p) => p.finished && p.character)
      .sort((a, b) => a.finishPosition! - b.finishPosition!)
      .map((p, i) => ({
        position: i + 1,
        playerId: p.id,
        name: p.name,
        character: p.character!,
        turnMs: p.turnMs ?? 0,
        questions: p.questions,
        checks: p.checks,
      }));
    this.hooks.finished(this);
  }

  // ---------------------------------------------------------------- visão

  /** Monta o estado que UM jogador específico pode ver (cada celular recebe só o que pode mostrar). */
  viewFor(viewerId: string): RoomView {
    const t = this.turn;
    const visible: Record<string, Character> = {};
    let own: Character | null = null;
    const viewer = this.players.get(viewerId);

    for (const p of this.players.values()) {
      if (!p.character || p.id === viewerId) continue;
      const show =
        this.phase === 'finished' ||
        (this.phase === 'turn' && p.finished);
      // O personagem da vez NÃO aparece na tela dos outros: ele já está na testa de quem pergunta,
      // e mostrar em todos os celulares arrisca o próprio jogador ver de relance.
      if (show) visible[p.id] = p.character;
    }

    if (viewer?.character) {
      // Apresentação: cada celular mostra o PRÓPRIO personagem (está na testa, para os outros lerem)
      if (this.phase === 'showcase' || this.phase === 'finished') own = viewer.character;
      else if (this.phase === 'review' && this.swap?.playerId === viewerId && this.swap.stage === 'reveal') own = viewer.character;
      else if (this.phase === 'turn' && viewer.finished) own = viewer.character;
      else if (this.phase === 'turn' && t?.playerId === viewerId && t.stage === 'reveal') own = viewer.character;
    }

    return {
      code: this.code,
      phase: this.phase,
      youId: viewerId,
      hostId: this.hostId,
      hostAwaySince: this.hostAwaySince,
      players: this.order.map((id) => this.publicPlayer(this.players.get(id)!)),
      settings: this.settings,
      categories: this.bank.categories,
      serverNow: Date.now(),
      phaseEndsAt: this.phaseEndsAt,
      turn: t
        ? {
            playerId: t.playerId,
            stage: t.stage,
            stageEndsAt: t.stageEndsAt,
            startedAt: t.startedAt,
            turnNumber: t.turnNumber,
            checks: t.checks,
            round: t.round,
          }
        : null,
      swap: this.swap ? { ...this.swap } : null,
      visible,
      own,
      results: this.results,
      matchNumber: this.matchNumber,
      lastAnswer: this.lastAnswer,
    };
  }

  private publicPlayer(p: Player): PublicPlayer {
    return {
      id: p.id,
      name: p.name,
      connected: p.connected,
      isHost: p.id === this.hostId,
      finished: p.finished,
      finishPosition: p.finishPosition,
      turnMs: p.turnMs,
      questions: p.questions,
      swaps: p.swaps,
    };
  }

  // ---------------------------------------------------------------- util

  private uniqueName(name: string, exceptId?: string) {
    const taken = new Set(
      [...this.players.values()].filter((p) => p.id !== exceptId).map((p) => p.name.toLowerCase()),
    );
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) {
      const candidate = `${name.slice(0, LIMITS.nameMax - 3)} ${i}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  private schedule(ms: number, fn: () => void) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      fn();
    }, ms);
    unref(this.timer);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private clearHostTimer() {
    if (this.hostTimer) clearTimeout(this.hostTimer);
    this.hostTimer = null;
  }

  private touch() {
    this.hooks.changed(this);
  }

  dispose() {
    this.clearTimer();
    this.clearHostTimer();
  }
}

export function cleanName(raw: unknown): string {
  const name = String(raw ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.nameMax);
  if (!name) fail('Digite um nome.');
  return name;
}
