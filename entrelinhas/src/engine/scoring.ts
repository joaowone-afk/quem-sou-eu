import type { CardId, PlayerGain, PlayerId, RoundResult } from './types';

interface ScoreInput {
  players: PlayerId[];
  /** null quando a narradora é a IA, que nunca pontua. */
  narratorId: PlayerId | null;
  narratorCard: CardId;
  picks: Record<PlayerId, CardId>;
  votes: Record<PlayerId, CardId>;
}

/**
 * Todos ou ninguém acerta: narrador 0, demais 2.
 * Alguns acertam: narrador 3 e cada um que acertou 3.
 * Sempre: +1 por voto recebido na própria carta (o narrador não recebe este bônus).
 */
export function scoreRound({ players, narratorId, narratorCard, picks, votes }: ScoreInput): RoundResult {
  const guessers = players.filter((p) => p !== narratorId);
  const correct = guessers.filter((p) => votes[p] === narratorCard);
  const outcome = correct.length === guessers.length ? 'all' : correct.length === 0 ? 'none' : 'some';
  const gains: Record<PlayerId, PlayerGain> = {};
  for (const p of players) {
    const hit = correct.includes(p);
    const base = outcome === 'some' ? (p === narratorId || hit ? 3 : 0) : p === narratorId ? 0 : 2;
    const bonus = p === narratorId ? 0 : guessers.filter((v) => votes[v] === picks[p]).length;
    gains[p] = { base, bonus, total: base + bonus };
  }
  return { outcome, correct, gains };
}
