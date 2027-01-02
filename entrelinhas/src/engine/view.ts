import { narratorId } from './game';
import type { CardId, Match, Phase, PlayerId, Round } from './types';

/**
 * O que UM aparelho pode saber. No modo local todos dividem a mesma tela; no futuro modo
 * online, o servidor guarda a partida completa e envia a cada jogador apenas esta visão.
 */
export interface PlayerView {
  phase: Phase;
  me: { id: PlayerId; hand: CardId[]; pick: CardId | null; vote: CardId | null };
  players: { id: PlayerId; name: string; avatar: string; color: string; score: number; acted: boolean }[];
  round: { number: number; narrator: Round['narrator']; clue: string | null; table: CardId[]; queue: PlayerId[] };
  /** Donos, votos e carta original: só depois que a votação termina. */
  reveal: Pick<Round, 'narratorCard' | 'picks' | 'votes' | 'result' | 'ai'> | null;
}

export function viewFor(m: Match, id: PlayerId): PlayerView {
  const r = m.round, me = m.players.find((p) => p.id === id)!;
  const open = m.phase === 'result' || m.phase === 'final';
  const mine = narratorId(r) === id ? r.narratorCard : (r.picks[id] ?? null);
  return {
    phase: m.phase,
    me: { id, hand: [...me.hand], pick: mine, vote: r.votes[id] ?? null },
    players: m.players.map(({ hand: _h, ...p }) => ({ ...p, acted: m.phase === 'vote' ? p.id in r.votes : p.id in r.picks })),
    round: { number: r.number, narrator: r.narrator, clue: r.clue, table: [...r.table], queue: [...r.queue] },
    reveal: open ? { narratorCard: r.narratorCard, picks: r.picks, votes: r.votes, result: r.result, ai: r.ai } : null,
  };
}
