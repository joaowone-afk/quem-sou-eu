// O computador só enxerga o histórico de perguntas, nunca o personagem do jogador.
import { CHARACTERS, QUESTIONS } from './characters';
import { candidates, type Action, type Entry, type Seat } from './game';

export type Level = 'facil' | 'dificil';

export function botMove(log: Entry[], seat: Seat, level: Level, rng: () => number = Math.random): Action {
  const left = candidates(log, seat);
  const any = <T>(list: T[]) => list[Math.floor(rng() * list.length)];
  if (left.length <= 1) return { type: 'guess', character: left[0] ?? 0 };

  const useful = QUESTIONS.map((q) => ({ q, yes: left.filter((id) => q.test(CHARACTERS[id])).length }))
    .filter((x) => x.yes > 0 && x.yes < left.length);
  if (!useful.length) return { type: 'guess', character: any(left) };

  if (level === 'facil') return { type: 'ask', question: any(useful).q.id };

  // Difícil: a pergunta que mais se aproxima de dividir os suspeitos ao meio.
  const score = (yes: number) => Math.abs(left.length - 2 * yes);
  const best = Math.min(...useful.map((x) => score(x.yes)));
  return { type: 'ask', question: any(useful.filter((x) => score(x.yes) === best)).q.id };
}
