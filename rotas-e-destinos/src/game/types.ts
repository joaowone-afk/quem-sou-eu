export const TRAIN_COLORS = ['red', 'blue', 'green', 'yellow', 'black', 'white', 'orange', 'pink'] as const;
export type TrainColor = (typeof TRAIN_COLORS)[number];
export type Card = TrainColor | 'loco';
export const ALL_CARDS: readonly Card[] = [...TRAIN_COLORS, 'loco'];
export type RouteColor = TrainColor | 'gray';

export interface City {
  id: number;
  name: string;
  x: number;
  y: number;
  /** posição do rótulo em relação à cidade */
  anchor: 'start' | 'middle' | 'end';
  dx: number;
  dy: number;
}

export interface Route {
  id: number;
  a: number;
  b: number;
  length: number;
  color: RouteColor;
  /** id da outra via, quando a rota é dupla */
  twin: number | null;
}

export interface Ticket { id: number; a: number; b: number; points: number }

export type Hand = Record<Card, number>;

export interface PlayerConfig { name: string; color: string; isBot: boolean }

export interface PlayerStats {
  cardsFromDeck: number;
  cardsFromMarket: number;
  locosDrawn: number;
  ticketDraws: number;
  turns: number;
}

export interface Player extends PlayerConfig {
  hand: Hand;
  tickets: number[];
  wagons: number;
  routePoints: number;
  stats: PlayerStats;
}

/** setup: escolha inicial de objetivos. drawing: já comprou 1 carta. tickets: escolhendo objetivos. */
export type Phase = 'setup' | 'turn' | 'drawing' | 'tickets' | 'over';

export interface LogEntry { n: number; player: number | null; text: string }

export interface GameState {
  version: number;
  rng: number;
  players: Player[];
  current: number;
  phase: Phase;
  deck: Card[];
  discard: Card[];
  market: Card[];
  ticketDeck: number[];
  /** objetivos oferecidos ao jogador atual (fases setup e tickets) */
  offer: number[];
  claimed: Record<number, number>;
  /** turnos que ainda faltam depois do aviso de última rodada (null = não ativado) */
  finalTurns: number | null;
  lastRoundBy: number | null;
  passStreak: number;
  turnNumber: number;
  log: LogEntry[];
  logSeq: number;
}

export type Action =
  | { type: 'keepTickets'; keep: number[] }
  | { type: 'drawDeck' }
  | { type: 'drawMarket'; index: number }
  | { type: 'claim'; routeId: number; color: TrainColor | 'loco'; locos: number }
  | { type: 'drawTickets' }
  | { type: 'pass' };

export interface PlayerResult {
  player: number;
  routePoints: number;
  ticketPoints: number;
  penalty: number;
  longestLength: number;
  longestBonus: number;
  total: number;
  completed: number[];
  failed: number[];
  rank: number;
}
