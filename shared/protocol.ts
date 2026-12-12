/**
 * Contrato de comunicação entre cliente e servidor (Socket.IO).
 * Este arquivo é importado pelos dois lados — mantenha-o sem dependências.
 */

export type Phase = 'lobby' | 'prepare' | 'showcase' | 'turn' | 'finished';

/**
 * Etapas de um turno:
 * - intro:     "É A SUA VEZ!" — aguardando o jogador apertar REVELAR
 * - countdown: "COLOQUE O CELULAR NA TESTA!" — 5 s
 * - reveal:    personagem visível SOMENTE para o próprio jogador — 5 s
 * - play:      perguntas e respostas (SIM / NÃO / CONFERIR / ACERTEI)
 */
export type TurnStage = 'intro' | 'countdown' | 'reveal' | 'play';

export type Answer = 'yes' | 'no';
export type AnswerMode = 'majority' | 'individual';

export interface Character {
  name: string;
  category: string; // id da categoria
}

export interface CategoryInfo {
  id: string;
  name: string;
  emoji: string;
  count: number;
}

export interface Settings {
  categories: string[]; // ids das categorias selecionadas
  answerMode: AnswerMode;
  allowLateJoin: boolean;
  showCurrentToOthers: boolean;
}

export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
  isHost: boolean;
  finished: boolean;
  finishPosition: number | null;
  turnMs: number | null;
}

export interface QuestionView {
  id: string;
  number: number;
  askedAt: number;
  answers: { playerId: string; name: string; answer: Answer }[];
  expected: number; // quantos jogadores conectados podem responder
}

export interface TurnView {
  playerId: string;
  stage: TurnStage;
  stageEndsAt: number | null; // epoch ms do servidor
  startedAt: number;
  turnNumber: number;
  checks: number; // quantas vezes usou CONFERIR
  question: QuestionView | null;
}

export interface ResultRow {
  position: number;
  playerId: string;
  name: string;
  character: Character;
  turnMs: number;
  questions: number;
  checks: number;
}

/** Estado personalizado: cada jogador recebe apenas o que pode ver. */
export interface RoomView {
  code: string;
  phase: Phase;
  youId: string;
  hostId: string;
  hostAwaySince: number | null;
  players: PublicPlayer[]; // já na ordem definida pelo HOST
  settings: Settings;
  categories: CategoryInfo[];
  serverNow: number;
  phaseEndsAt: number | null; // prepare / showcase
  turn: TurnView | null;
  /** personagens de OUTROS jogadores que você está autorizado a ver agora */
  visible: Record<string, Character>;
  /** seu próprio personagem — só existe durante a revelação autorizada ou após acertar */
  own: Character | null;
  results: ResultRow[] | null;
  matchNumber: number;
}

export interface Ack<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface SessionInfo {
  code: string;
  playerId: string;
  token: string;
}

export interface ClientToServer {
  'time:sync': (t0: number, ack: (serverNow: number) => void) => void;
  'room:create': (p: { name: string }, ack: (a: Ack<SessionInfo>) => void) => void;
  'room:join': (p: { code: string; name: string }, ack: (a: Ack<SessionInfo>) => void) => void;
  'room:resume': (p: SessionInfo, ack: (a: Ack<SessionInfo>) => void) => void;
  'room:leave': (ack: (a: Ack) => void) => void;
  'host:rename': (p: { playerId: string; name: string }, ack: (a: Ack) => void) => void;
  'host:kick': (p: { playerId: string }, ack: (a: Ack) => void) => void;
  'host:reorder': (p: { order: string[] }, ack: (a: Ack) => void) => void;
  'host:shuffle': (ack: (a: Ack) => void) => void;
  'host:settings': (p: Partial<Settings>, ack: (a: Ack) => void) => void;
  'host:start': (ack: (a: Ack) => void) => void;
  'host:playAgain': (ack: (a: Ack) => void) => void;
  'host:transfer': (p: { playerId: string }, ack: (a: Ack) => void) => void;
  'turn:reveal': (ack: (a: Ack) => void) => void;
  'turn:check': (ack: (a: Ack) => void) => void;
  'turn:ask': (ack: (a: Ack) => void) => void;
  'turn:answer': (p: { questionId: string; answer: Answer }, ack: (a: Ack) => void) => void;
  'turn:guessed': (ack: (a: Ack) => void) => void;
}

export interface ServerToClient {
  state: (v: RoomView) => void;
  kicked: (reason: string) => void;
  'session:replaced': () => void;
}

export const DURATIONS = {
  prepare: 5_000,
  showcase: 10_000,
  countdown: 5_000,
  reveal: 5_000,
};

export const LIMITS = {
  minPlayers: 2,
  maxPlayers: 20,
  nameMax: 20,
};
