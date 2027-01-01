/**
 * Contrato de comunicação entre cliente e servidor (Socket.IO).
 * Este arquivo é importado pelos dois lados — mantenha-o sem dependências.
 */

/**
 * review: depois da apresentação geral, quem o grupo achar que não conhece o próprio personagem
 * toca TROCAR no próprio celular (o novo aparece na testa dele). O HOST inicia as perguntas.
 */
export type Phase = 'lobby' | 'prepare' | 'showcase' | 'review' | 'turn' | 'finished';

/**
 * Etapas de um turno:
 * - intro:     "É A SUA VEZ!" — aguardando o jogador apertar REVELAR (só na 1ª rodada de cada jogador)
 * - countdown: "COLOQUE O CELULAR NA TESTA!" — 5 s
 * - reveal:    personagem visível SOMENTE para o próprio jogador — 5 s
 * - play:      o jogador pergunta em voz alta e marca a resposta (SIM / NÃO), CONFERIR ou ACERTEI
 */
export type TurnStage = 'intro' | 'countdown' | 'reveal' | 'play';

export type Answer = 'yes' | 'no';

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
  allowLateJoin: boolean;
}

export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
  isHost: boolean;
  finished: boolean;
  finishPosition: number | null;
  /** tempo total somado de todas as vezes do jogador */
  turnMs: number | null;
  /** quantas perguntas já respondeu (SIM/NÃO) */
  questions: number;
  /** quantas vezes o personagem foi trocado na etapa de troca */
  swaps: number;
}

/** Troca em andamento: o celular do jogador mostra o novo personagem na testa. */
export interface SwapView {
  playerId: string;
  stage: 'countdown' | 'reveal';
  stageEndsAt: number;
}

export interface LastAnswer {
  playerId: string;
  name: string;
  answer: Answer;
  at: number;
}

export interface TurnView {
  playerId: string;
  stage: TurnStage;
  stageEndsAt: number | null; // epoch ms do servidor
  startedAt: number;
  turnNumber: number;
  checks: number; // quantas vezes usou CONFERIR nesta vez
  /** rodada do jogador da vez (1 = primeira vez dele, com REVELAR obrigatório) */
  round: number;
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
  swap: SwapView | null;
  /** personagens de OUTROS jogadores que você está autorizado a ver agora */
  visible: Record<string, Character>;
  /** seu próprio personagem — só na apresentação (celular na testa), na revelação do seu turno ou após acertar */
  own: Character | null;
  results: ResultRow[] | null;
  matchNumber: number;
  /** resposta registrada na vez anterior (para mostrar a todos) */
  lastAnswer: LastAnswer | null;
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

/** Eventos cliente → servidor e seus dados. A sala é escolhida pela URL do WebSocket (/ws/CODIGO). */
export interface ClientEvents {
  'time:sync': number;
  'room:create': { name: string };
  'room:join': { name: string };
  'room:resume': { playerId: string; token: string };
  'room:leave': undefined;
  'host:rename': { playerId: string; name: string };
  'host:kick': { playerId: string };
  'host:reorder': { order: string[] };
  'host:shuffle': undefined;
  'host:settings': Partial<Settings>;
  'host:start': undefined;
  'host:playAgain': undefined;
  'host:transfer': { playerId: string };
  'host:beginTurns': undefined;
  'review:swap': undefined;
  'turn:reveal': undefined;
  'turn:check': undefined;
  'turn:answer': { answer: Answer };
  'turn:guessed': undefined;
}
export type ClientEvent = keyof ClientEvents;

/** Mensagem enviada pelo cliente. `i` presente = espera resposta (ack). */
export interface WireIn {
  i?: number;
  e: ClientEvent | 'ping';
  p?: unknown;
}

/** Mensagens enviadas pelo servidor. */
export type WireOut =
  | { a: number; r: Ack }
  | { e: 'state'; p: RoomView }
  | { e: 'kicked'; p: string }
  | { e: 'session:replaced' }
  | { e: 'pong' };

export const DURATIONS = {
  prepare: 5_000,
  showcase: 10_000,
  countdown: 5_000,
  swapCountdown: 4_000,
  reveal: 5_000,
};

export const LIMITS = {
  minPlayers: 2,
  maxPlayers: 20,
  nameMax: 20,
};
