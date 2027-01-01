// Regras puras, usadas pelo servidor (partida online) e pelo navegador (contra o computador).
import { CHARACTERS, QUESTIONS } from './characters';

export type Seat = 0 | 1;

export type Entry =
  | { kind: 'ask'; by: Seat; question: string; answer: boolean }
  | { kind: 'guess'; by: Seat; character: number; correct: boolean };

export interface State {
  round: number;
  secrets: [number, number];
  turn: Seat;
  winner: Seat | null;
  log: Entry[];
  rematch: [boolean, boolean];
}

export type Action =
  | { type: 'ask'; question: string }
  | { type: 'guess'; character: number }
  | { type: 'rematch' };

export interface View {
  round: number;
  you: Seat;
  yourSecret: number;
  /** Só é enviado quando a partida termina. */
  theirSecret: number | null;
  turn: Seat;
  winner: Seat | null;
  log: Entry[];
  rematch: [boolean, boolean];
}

export const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

const pick = (rng: () => number) => Math.floor(rng() * CHARACTERS.length);

export function newRound(round = 1, rng: () => number = Math.random): State {
  return {
    round,
    secrets: [pick(rng), pick(rng)],
    turn: round % 2 === 1 ? 0 : 1, // quem começa alterna a cada partida
    winner: null,
    log: [],
    rematch: [false, false],
  };
}

/** Devolve o novo estado, ou `null` se a jogada não for permitida. */
export function apply(s: State, by: Seat, a: Action, rng: () => number = Math.random): State | null {
  if (a.type === 'rematch') {
    if (s.winner === null) return null;
    const rematch: [boolean, boolean] = [...s.rematch];
    rematch[by] = true;
    return rematch[0] && rematch[1] ? newRound(s.round + 1, rng) : { ...s, rematch };
  }
  if (s.winner !== null || s.turn !== by) return null;
  const rival = s.secrets[other(by)];

  if (a.type === 'ask') {
    const q = QUESTIONS.find((x) => x.id === a.question);
    if (!q || s.log.some((e) => e.kind === 'ask' && e.by === by && e.question === q.id)) return null;
    const answer = q.test(CHARACTERS[rival]);
    return { ...s, turn: other(by), log: [...s.log, { kind: 'ask', by, question: q.id, answer }] };
  }

  if (a.type === 'guess') {
    if (!CHARACTERS[a.character]) return null;
    const correct = a.character === rival;
    // Como no jogo de mesa: palpite errado entrega a vitória.
    return { ...s, winner: correct ? by : other(by), log: [...s.log, { kind: 'guess', by, character: a.character, correct }] };
  }
  return null;
}

export function viewFor(s: State, seat: Seat): View {
  return {
    round: s.round,
    you: seat,
    yourSecret: s.secrets[seat],
    theirSecret: s.winner === null ? null : s.secrets[other(seat)],
    turn: s.turn,
    winner: s.winner,
    log: s.log,
    rematch: s.rematch,
  };
}

/** Personagens ainda compatíveis com tudo o que `seat` já descobriu. */
export function candidates(log: Entry[], seat: Seat): number[] {
  return CHARACTERS.filter((c) =>
    log.every((e) => {
      if (e.by !== seat) return true;
      if (e.kind === 'guess') return e.correct ? c.id === e.character : c.id !== e.character;
      const q = QUESTIONS.find((x) => x.id === e.question)!;
      return q.test(c) === e.answer;
    }),
  ).map((c) => c.id);
}
