import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../src/shared/characters';
import { apply, newRound, type State } from '../src/shared/game';

const fixed: State = { ...newRound(1, () => 0), secrets: [0, 5] };

describe('personagens', () => {
  it('são 24, com nomes e aparências únicos', () => {
    expect(CHARACTERS).toHaveLength(24);
    expect(new Set(CHARACTERS.map((c) => c.name)).size).toBe(24);
    const looks = CHARACTERS.map((c) => JSON.stringify([c.woman, c.skin, c.hair, c.style, [...c.traits].sort()]));
    expect(new Set(looks).size).toBe(24);
  });
});

describe('regras', () => {
  it('passar o celular muda a vez', () => {
    expect(apply(fixed, { type: 'pass' }).turn).toBe(1);
  });
  it('palpite certo vence e errado perde', () => {
    expect(apply(fixed, { type: 'guess', character: 5 }).winner).toBe(0);
    expect(apply(fixed, { type: 'guess', character: 6 }).winner).toBe(1);
    expect(apply(fixed, { type: 'guess', character: 99 })).toBe(fixed);
  });
  it('depois do fim só aceita revanche, que troca quem começa', () => {
    const over = apply(fixed, { type: 'guess', character: 5 });
    expect(apply(over, { type: 'pass' })).toBe(over);
    expect(apply(over, { type: 'rematch' })).toMatchObject({ round: 2, turn: 1, winner: null, guess: null });
  });
});
