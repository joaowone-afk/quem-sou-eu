// As perguntas são feitas em voz alta; o jogo só cuida dos segredos, da vez e do palpite.
import { CHARACTERS } from './characters';

export type Seat = 0 | 1;

export interface State {
  round: number;
  secrets: [number, number];
  turn: Seat;
  guess: number | null;
  winner: Seat | null;
}

export type Action = { type: 'pass' } | { type: 'guess'; character: number } | { type: 'rematch' };

export const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

const pick = (rng: () => number) => Math.floor(rng() * CHARACTERS.length);

export function newRound(round = 1, rng: () => number = Math.random): State {
  return {
    round,
    secrets: [pick(rng), pick(rng)],
    turn: round % 2 === 1 ? 0 : 1, // quem começa alterna a cada partida
    guess: null,
    winner: null,
  };
}

export function apply(s: State, a: Action, rng: () => number = Math.random): State {
  if (a.type === 'rematch') return s.winner === null ? s : newRound(s.round + 1, rng);
  if (s.winner !== null) return s;
  if (a.type === 'pass') return { ...s, turn: other(s.turn) };
  if (!CHARACTERS[a.character]) return s;
  // Como no jogo de mesa: palpite errado entrega a vitória.
  const correct = a.character === s.secrets[other(s.turn)];
  return { ...s, guess: a.character, winner: correct ? s.turn : other(s.turn) };
}
