/** Identificador opaco da carta: "001" a "200". A imagem está em /cards/<id>.webp */
export type CardId = string;
export type PlayerId = string;

export type NarratorMode = 'human' | 'ai' | 'alternate' | 'custom';
export type Difficulty = 'facil' | 'medio' | 'dificil';
export const STYLES = ['enigmatico', 'poetico', 'engracado', 'cultural', 'emocional', 'desafiador'] as const;
export type Style = (typeof STYLES)[number];
/** "variado": o servidor alterna os estilos para não repetir. */
export type StyleChoice = Style | 'variado';

export interface MatchConfig {
  narrator: NarratorMode;
  /** Rodadas narradas pela IA quando narrator = "custom". */
  aiRounds: number[];
  /** Número de rodadas, ou null para jogar até alguém chegar à casa 30. */
  rounds: number | null;
  difficulty: Difficulty;
  style: StyleChoice;
}

export interface PlayerSetup { name: string; avatar: string; color: string; /** Jogador controlado pela IA: tem mão, vota, narra e pontua como os outros. */ ai?: boolean }
export interface Player extends PlayerSetup { id: PlayerId; hand: CardId[]; score: number }

export type Narrator = { kind: 'human'; playerId: PlayerId } | { kind: 'ai' };
export type Phase = 'narrate' | 'ai' | 'choose' | 'reveal' | 'vote' | 'result' | 'final';
export type Outcome = 'all' | 'none' | 'some';

export interface PlayerGain { base: number; bonus: number; total: number }
export interface RoundResult { outcome: Outcome; correct: PlayerId[]; gains: Record<PlayerId, PlayerGain> }

export interface Round {
  number: number;
  narrator: Narrator;
  clue: string | null;
  narratorCard: CardId | null;
  /** Cartas dos participantes (sem o narrador). */
  picks: Record<PlayerId, CardId>;
  /** Cartas na mesa, já embaralhadas. Vazio até todos escolherem. */
  table: CardId[];
  votes: Record<PlayerId, CardId>;
  /** Quem ainda vai agir nesta etapa, na ordem em que o aparelho circula. */
  queue: PlayerId[];
  result: RoundResult | null;
  ai?: { style: Style; reading: string };
}

export interface Match {
  version: 1;
  id: string;
  rng: number;
  config: MatchConfig;
  players: Player[];
  aiHand: CardId[];
  deck: CardId[];
  discard: CardId[];
  /** Índice do próximo jogador a narrar. Rodadas da IA não consomem a vez de ninguém. */
  nextNarrator: number;
  phase: Phase;
  round: Round;
  history: Round[];
}

export type Action =
  | { type: 'clue'; playerId: PlayerId; card: CardId; clue: string; ai?: { style: Style; reading: string } }
  | { type: 'aiClue'; card: CardId; clue: string; style: Style; reading: string }
  /** A IA falhou ou não está configurada: a próxima pessoa assume a rodada. */
  | { type: 'aiToHuman' }
  | { type: 'pick'; playerId: PlayerId; card: CardId }
  | { type: 'openVoting' }
  | { type: 'vote'; playerId: PlayerId; card: CardId }
  | { type: 'next' };

export class RuleError extends Error {}
