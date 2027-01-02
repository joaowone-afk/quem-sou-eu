import { narratorId } from './game';
import type { Match, PlayerId } from './types';

export interface Award { key: string; title: string; winners: PlayerId[]; detail: string }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Classificação. Empates dividem a posição. */
export function ranking(m: Match) {
  return [...m.players].sort((a, b) => b.score - a.score).map((p, _, all) => ({ player: p, place: all.filter((q) => q.score > p.score).length + 1 }));
}

/** Prêmios calculados a partir do histórico real da partida. Um prêmio sem fatos que o sustentem não aparece. */
export function awards(m: Match): Award[] {
  const ids = m.players.map((p) => p.id);
  const zero = () => Object.fromEntries(ids.map((i) => [i, 0])) as Record<PlayerId, number>;
  const told = zero(), understood = zero(), heard = zero(); // como narrador
  const hits = zero(), votesCast = zero(), sixth = zero(), fooled = zero(), received = zero(), sparks = zero();

  for (const r of m.history) {
    const n = narratorId(r), voters = Object.keys(r.votes), correct = r.result!.correct;
    for (const v of voters) {
      votesCast[v]++;
      const target = Object.keys(r.picks).find((p) => r.picks[p] === r.votes[v]);
      if (target) { fooled[target]++; received[target]++; sparks[target]++; }
      else if (n) received[n]++;
    }
    for (const c of correct) { hits[c]++; sixth[c] += voters.length - correct.length; }
    if (n) { told[n]++; understood[n] += correct.length; heard[n] += voters.length; if (r.result!.outcome === 'some') sparks[n] += 3; }
  }

  const best = (score: Record<PlayerId, number>, pool = ids) => {
    const top = Math.max(-Infinity, ...pool.map((i) => score[i]));
    return { top, winners: pool.filter((i) => score[i] === top) };
  };
  const out: Award[] = [];
  const add = (key: string, title: string, b: { top: number; winners: PlayerId[] }, detail: (top: number, w: PlayerId) => string) => {
    if (b.top > 0 && b.winners.length) out.push({ key, title, winners: b.winners, detail: detail(b.top, b.winners[0]) });
  };

  const miss = Object.fromEntries(ids.map((i) => [i, heard[i] ? 1 - understood[i] / heard[i] : 0]));
  add('dificil', 'Mais difícil de entender', best(miss, ids.filter((i) => told[i])), (t) => `${Math.round(t * 100)}% dos votos erraram sua carta quando narrou`);
  add('criativo', 'Mais criativo', best(sparks), (t) => `${plural(t, 'ponto', 'pontos')} com boas pistas e cartas convincentes`);
  add('intuitivo', 'Mais intuitivo', best(sixth), (t) => `acertou enquanto outros erravam: ${plural(t, 'voto superado', 'votos superados')}`);
  add('enganou', 'Maior ilusionista', best(fooled), (t) => `enganou os adversários ${plural(t, 'vez', 'vezes')}`);
  add('acertou', 'Olhar certeiro', best(hits), (t, w) => `acertou ${t} de ${plural(votesCast[w], 'votação', 'votações')}`);
  add('votos', 'Ímã de votos', best(received), (t) => `${plural(t, 'voto recebido', 'votos recebidos')} no total`);
  return out;
}
