import { describe, expect, it } from 'vitest';
import { botMove, type Level } from '../src/shared/bot';
import { CHARACTERS, QUESTIONS } from '../src/shared/characters';
import { apply, newRound, viewFor, type State } from '../src/shared/game';

const fixed: State = { ...newRound(1, () => 0), secrets: [0, 5] };

describe('personagens', () => {
  it('são 24, com nomes únicos', () => {
    expect(CHARACTERS).toHaveLength(24);
    expect(new Set(CHARACTERS.map((c) => c.name)).size).toBe(24);
  });
  it('sempre podem ser diferenciados pelas perguntas', () => {
    const signatures = CHARACTERS.map((c) => QUESTIONS.map((q) => (q.test(c) ? 1 : 0)).join(''));
    expect(new Set(signatures).size).toBe(CHARACTERS.length);
  });
});

describe('regras', () => {
  it('responde sobre o personagem do rival e passa a vez', () => {
    const s = apply(fixed, 0, { type: 'ask', question: 'barba' })!;
    expect(s.log[0]).toMatchObject({ answer: true });
    expect(s.turn).toBe(1);
  });
  it('rejeita jogada fora da vez, repetida ou inválida', () => {
    expect(apply(fixed, 1, { type: 'ask', question: 'barba' })).toBeNull();
    expect(apply(fixed, 0, { type: 'ask', question: 'x' })).toBeNull();
    expect(apply(fixed, 0, { type: 'guess', character: 99 })).toBeNull();
    const s = apply(apply(fixed, 0, { type: 'ask', question: 'barba' })!, 1, { type: 'ask', question: 'barba' })!;
    expect(apply(s, 0, { type: 'ask', question: 'barba' })).toBeNull();
  });
  it('palpite certo vence e errado perde', () => {
    expect(apply(fixed, 0, { type: 'guess', character: 5 })!.winner).toBe(0);
    expect(apply(fixed, 0, { type: 'guess', character: 6 })!.winner).toBe(1);
  });
  it('não revela o segredo do rival antes do fim', () => {
    expect(viewFor(fixed, 0).theirSecret).toBeNull();
    expect(viewFor(apply(fixed, 0, { type: 'guess', character: 5 })!, 1).theirSecret).toBe(0);
  });
  it('a revanche exige os dois e troca quem começa', () => {
    const over = apply(fixed, 0, { type: 'guess', character: 5 })!;
    const one = apply(over, 0, { type: 'rematch' })!;
    expect(one.round).toBe(1);
    expect(apply(one, 1, { type: 'rematch' })).toMatchObject({ round: 2, turn: 1, winner: null, log: [] });
  });
});

describe('computador', () => {
  it.each<Level>(['facil', 'dificil'])('acerta qualquer personagem no nível %s', (level) => {
    for (const c of CHARACTERS) {
      let s: State = { ...newRound(1), secrets: [0, c.id] };
      for (let i = 0; i < 25 && s.winner === null; i++) {
        s = apply({ ...s, turn: 0 }, 0, botMove(s.log, 0, level))!;
      }
      expect(s.winner).toBe(0);
    }
  });
});
