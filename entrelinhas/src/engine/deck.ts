import type { CardId } from './types';

export const DECK_SIZE = 200;
export const HAND_SIZE = 6;
export const ALL_CARDS: readonly CardId[] = Array.from({ length: DECK_SIZE }, (_, i) => String(i + 1).padStart(3, '0'));
export const isCard = (v: unknown): v is CardId => typeof v === 'string' && ALL_CARDS.includes(v);

/** Gerador determinístico (mulberry32). O estado fica na partida, então tudo é reproduzível. */
export function nextRandom(state: { rng: number }): number {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Fisher-Yates. Devolve uma nova lista. */
export function shuffle<T>(state: { rng: number }, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
