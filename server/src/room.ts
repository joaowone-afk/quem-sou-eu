import {
  DURATIONS,
  LIMITS,
  type Answer,
  type Character,
  type Phase,
  type PublicPlayer,
  type ResultRow,
  type RoomView,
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
const ASK_DEBOUNCE_MS = 800;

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
}

interface Question {
  id: string;
  number: number;
  askedAt: number;
  answers: Map<string, Answer>;
}

interface Turn {
  playerId: string;
  stage: TurnStage;
  stageEndsAt: number | null;
  startedAt: number;
  turnNumber: number;
  checks: number;
  questionCount: number;
  question: Question | null;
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
  results: ResultRow[] | null = null;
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
      answerMode: 'majority',
      allowLateJoin: false,
      showCurrentToOthers: true,
    };
  }

  // ------------------------------------------------------------------ jogadores

  get inGame() {
    return this.phase === 'prepare' || this.phase === 'showcase' || this.phase === 'turn';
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
    if (this.phase === 'turn' && this.turn?.playerId === playerId) {
      this.nextTurn();
    } else if (this.phase === 'turn' && this.turn?.question) {
      this.turn.question.answers.delete(playerId);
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
    if (patch.answerMode === 'majority' || patch.answerMode === 'individual') s.answerMode = patch.answerMode;
    if (typeof patch.allowLateJoin === 'boolean') s.allowLateJoin = patch.allowLateJoin;
    if (typeof patch.showCurrentToOthers === 'boolean') s.showCurrentToOthers = patch.showCurrentToOthers;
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
      });
      this.usedCharacters.add(chars[i].name);
    });
    this.matchNumber++;
    this.turnCounter = 0;
    this.results = null;
    this.turn = null;
    this.phase = 'prepare';
    this.phaseEndsAt = Date.now() + dur(DURATIONS.prepare);
    this.schedule(dur(DURATIONS.prepare), () => {
      this.phase = 'showcase';
      this.phaseEndsAt = Date.now() + dur(DURATIONS.showcase);
      this.schedule(dur(DURATIONS.showcase), () => {
        this.phaseEndsAt = null;
        this.nextTurn();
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
    this.results = null;
    for (const p of this.players.values()) {
      Object.assign(p, { character: null, finished: false, finishPosition: null, turnMs: null, questions: 0, checks: 0 });
    }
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
    t.question = null;
    this.runRevealSequence(t);
  }

  ask(playerId: string) {
    const t = this.requireTurn(playerId, 'play');
    if (t.question && Date.now() - t.question.askedAt < ASK_DEBOUNCE_MS) fail('Aguarde um instante.');
    t.questionCount++;
    this.players.get(playerId)!.questions++;
    t.question = { id: randomUUID(), number: t.questionCount, askedAt: Date.now(), answers: new Map() };
    this.touch();
  }

  answer(playerId: string, questionId: string, answer: Answer) {
    if (this.phase !== 'turn' || !this.turn) fail('Não há turno em andamento.');
    const t = this.turn!;
    if (t.playerId === playerId) fail('Você não pode responder a sua própria pergunta.');
    if (!this.players.has(playerId)) fail('Jogador não encontrado.');
    if (!t.question || t.question.id !== questionId) fail('Esta pergunta já foi encerrada.');
    if (answer !== 'yes' && answer !== 'no') fail('Resposta inválida.');
    t.question.answers.set(playerId, answer);
    this.touch();
  }

  guessed(playerId: string) {
    const t = this.requireTurn(playerId, 'play');
    const p = this.players.get(playerId)!;
    p.finished = true;
    p.finishPosition = [...this.players.values()].filter((x) => x.finished).length;
    p.turnMs = Date.now() - t.startedAt;
    this.nextTurn();
    this.touch();
  }

  private nextTurn() {
    this.clearTimer();
    const nextId = this.order.find((id) => !this.players.get(id)!.finished);
    if (!nextId) {
      this.finish();
      return;
    }
    this.turnCounter++;
    this.phase = 'turn';
    this.turn = {
      playerId: nextId,
      stage: 'intro',
      stageEndsAt: null,
      startedAt: Date.now(),
      turnNumber: this.turnCounter,
      checks: 0,
      questionCount: 0,
      question: null,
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

  /** Monta o estado que UM jogador específico pode ver. Personagens nunca vazam para o próprio dono. */
  viewFor(viewerId: string): RoomView {
    const t = this.turn;
    const visible: Record<string, Character> = {};
    let own: Character | null = null;
    const viewer = this.players.get(viewerId);

    for (const p of this.players.values()) {
      if (!p.character || p.id === viewerId) continue;
      const show =
        this.phase === 'showcase' ||
        this.phase === 'finished' ||
        (this.phase === 'turn' && p.finished) ||
        (this.phase === 'turn' && this.settings.showCurrentToOthers && t?.playerId === p.id);
      if (show) visible[p.id] = p.character;
    }

    if (viewer?.character) {
      if (this.phase === 'finished') own = viewer.character;
      else if (this.phase === 'turn' && viewer.finished) own = viewer.character;
      else if (this.phase === 'turn' && t?.playerId === viewerId && t.stage === 'reveal') own = viewer.character;
    }

    const connectedOthers = t
      ? [...this.players.values()].filter((p) => p.connected && p.id !== t.playerId).length
      : 0;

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
            question: t.question
              ? {
                  id: t.question.id,
                  number: t.question.number,
                  askedAt: t.question.askedAt,
                  expected: connectedOthers,
                  answers: [...t.question.answers].map(([playerId, answer]) => ({
                    playerId,
                    answer,
                    name: this.players.get(playerId)?.name ?? '?',
                  })),
                }
              : null,
          }
        : null,
      visible,
      own,
      results: this.results,
      matchNumber: this.matchNumber,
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
