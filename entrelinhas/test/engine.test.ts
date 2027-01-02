import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ALL_CARDS, HAND_SIZE, nextRandom } from '../src/engine/deck';
import { apply, createMatch, isOver, narratorId, ownerOf, TRACK } from '../src/engine/game';
import { scoreRound } from '../src/engine/scoring';
import { awards, ranking } from '../src/engine/stats';
import { viewFor } from '../src/engine/view';
import { RuleError, type Match, type MatchConfig } from '../src/engine/types';

const cfg = (o: Partial<MatchConfig> = {}): MatchConfig => ({ narrator: 'human', aiRounds: [], rounds: null, difficulty: 'medio', style: 'variado', ...o });
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `J${i + 1}`, avatar: 'raposa', color: '#fff' }));
const COUNTS = [3, 4, 5, 6, 7, 8];

/** Nenhuma carta some nem se duplica, em nenhum momento. */
function checkCards(m: Match) {
  const onTable = m.phase === 'final' || m.phase === 'result' || m.phase === 'vote' || m.phase === 'reveal' ? m.round.table : [m.round.narratorCard, ...Object.values(m.round.picks)].filter(Boolean);
  const all = [...m.deck, ...m.discard, ...m.aiHand, ...m.players.flatMap((p) => p.hand), ...onTable];
  expect(new Set(all).size).toBe(all.length);
  expect(all.length).toBe(ALL_CARDS.length);
}

/** Joga até a fase de votação. */
function toVote(m: Match): Match {
  if (m.phase === 'ai') m = apply(m, { type: 'aiClue', card: m.aiHand[0], clue: 'eco', style: 'poetico', reading: '...' });
  else m = apply(m, { type: 'clue', playerId: narratorId(m.round)!, card: m.players.find((p) => p.id === narratorId(m.round))!.hand[0], clue: 'eco' });
  checkCards(m);
  while (m.phase === 'choose') { const id = m.round.queue[0]; m = apply(m, { type: 'pick', playerId: id, card: m.players.find((p) => p.id === id)!.hand[2] }); checkCards(m); }
  return apply(m, { type: 'openVoting' });
}
/** Vota com exatamente `hits` acertos. */
function voteWith(m: Match, hits: number): Match {
  let k = 0;
  while (m.phase === 'vote') {
    const id = m.round.queue[0], wrong = m.round.table.filter((c) => c !== m.round.narratorCard && c !== m.round.picks[id]);
    m = apply(m, { type: 'vote', playerId: id, card: k++ < hits ? m.round.narratorCard! : wrong[k % wrong.length] });
  }
  return m;
}

describe('baralho', () => {
  it('tem 200 cartas, cada uma com uma imagem diferente', () => {
    const sums = ALL_CARDS.map((c) => { const f = `public/cards/${c}.webp`; expect(existsSync(f)).toBe(true); return createHash('sha1').update(readFileSync(f)).digest('hex'); });
    expect(ALL_CARDS.length).toBe(200);
    expect(new Set(sums).size).toBe(200);
  });
  it('sementes diferentes embaralham diferente; a mesma repete', () => {
    const a = createMatch(people(4), cfg(), 1), b = createMatch(people(4), cfg(), 2), c = createMatch(people(4), cfg(), 1);
    expect(a.deck).not.toEqual(b.deck);
    expect(a.deck).toEqual(c.deck);
  });
});

describe('pontuação: todas as quantidades de acertos', () => {
  for (const n of COUNTS) for (const ai of [false, true]) {
    const voters = ai ? n : n - 1;
    for (let hits = 0; hits <= voters; hits++) {
      it(`${n} jogadores, narrador ${ai ? 'IA' : 'humano'}, ${hits}/${voters} acertos`, () => {
        const m = voteWith(toVote(createMatch(people(n), cfg({ narrator: ai ? 'ai' : 'human' }), 7 + n * 31 + hits)), hits);
        const r = m.round, nid = narratorId(r), everyoneOrNone = hits === 0 || hits === voters;
        expect(r.result!.outcome).toBe(hits === 0 ? 'none' : hits === voters ? 'all' : 'some');
        for (const p of m.players) {
          const g = r.result!.gains[p.id];
          const votesForMe = p.id === nid ? 0 : Object.values(r.votes).filter((v) => v === r.picks[p.id]).length;
          const base = p.id === nid ? (everyoneOrNone ? 0 : 3) : everyoneOrNone ? 2 : r.votes[p.id] === r.narratorCard ? 3 : 0;
          expect(g).toEqual({ base, bonus: votesForMe, total: base + votesForMe });
          expect(p.score).toBe(g.total);
        }
        expect(Object.keys(r.result!.gains).length).toBe(n); // a IA não entra no placar
      });
    }
  }
  it('exemplo conferido à mão', () => {
    const r = scoreRound({ players: ['a', 'b', 'c', 'd'], narratorId: 'a', narratorCard: '1', picks: { b: '2', c: '3', d: '4' }, votes: { b: '1', c: '2', d: '2' } });
    expect(Object.values(r.gains).map((g) => g.total)).toEqual([3, 5, 0, 0]);
  });
});

describe('partidas completas simuladas', () => {
  for (const n of COUNTS) for (const mode of ['human', 'ai', 'alternate', 'custom'] as const)
    it(`${n} jogadores, modo ${mode}: 25 partidas até o fim`, () => {
      for (let g = 0; g < 25; g++) {
        const dice = { rng: g * 977 + n }, rounds = g % 3 === 0 ? 1 + (g % 12) : null;
        let m = createMatch(people(n), cfg({ narrator: mode, aiRounds: [2, 3, 7], rounds }), g * 101 + n);
        const narrators: string[] = [];
        while (m.phase !== 'final') {
          if (m.phase === 'ai' || m.phase === 'narrate') {
            for (const p of m.players) expect(p.hand.length).toBe(HAND_SIZE);
            const ai = mode === 'ai' || (mode === 'alternate' && m.round.number % 2 === 0) || (mode === 'custom' && [2, 3, 7].includes(m.round.number));
            expect(m.phase).toBe(ai ? 'ai' : 'narrate');
            if (!ai) narrators.push(narratorId(m.round)!);
          }
          const before = m.players.map((p) => p.score);
          m = toVote(m);
          expect(m.round.table.length).toBe(m.round.narrator.kind === 'ai' ? n + 1 : n);
          while (m.phase === 'vote') { const id = m.round.queue[0], ok = m.round.table.filter((c) => c !== m.round.picks[id]); m = apply(m, { type: 'vote', playerId: id, card: ok[Math.floor(nextRandom(dice) * ok.length)] }); }
          m.players.forEach((p, i) => expect(p.score).toBe(before[i] + m.round.result!.gains[p.id].total));
          const over = isOver(m);
          expect(over).toBe(m.players.some((p) => p.score >= TRACK) || m.round.number === rounds);
          m = apply(m, { type: 'next' });
          expect(m.phase === 'final').toBe(over);
          if (!over) checkCards(m);
        }
        narrators.forEach((id, i) => expect(id).toBe(`p${(i % n) + 1}`));
        expect(ranking(m)[0].place).toBe(1);
        for (const a of awards(m)) expect(a.winners.length).toBeGreaterThan(0);
      }
    });

  it('reembaralha o descarte quando o baralho acaba, sem duplicar cartas', () => {
    let m = createMatch(people(8), cfg({ rounds: 30 }), 5), reshuffles = 0;
    for (const p of m.players) p.score = -1000; // impede o fim pela casa 30
    for (let i = 0; i < 29; i++) { const d = m.deck.length; const played = [...(m = voteWith(toVote(m), 1)).round.table]; m = apply(m, { type: 'next' }); if (m.deck.length > d) { reshuffles++; for (const c of played) expect(m.players.some((p) => p.hand.includes(c))).toBe(false); } checkCards(m); }
    expect(reshuffles).toBeGreaterThan(0);
  });
});

describe('regras', () => {
  const base = () => createMatch(people(4), cfg(), 3);
  const bad = (f: () => unknown) => expect(f).toThrow(RuleError);
  it('valida jogadores e nomes', () => { bad(() => createMatch(people(2), cfg(), 1)); bad(() => createMatch(people(9), cfg(), 1)); bad(() => createMatch([...people(3), { name: ' j1 ', avatar: '', color: '' }], cfg(), 1)); });
  it('só o narrador dá a pista, com carta da própria mão e texto válido', () => {
    const m = base();
    bad(() => apply(m, { type: 'clue', playerId: 'p2', card: m.players[1].hand[0], clue: 'x' }));
    bad(() => apply(m, { type: 'clue', playerId: 'p1', card: m.players[1].hand[0], clue: 'x' }));
    bad(() => apply(m, { type: 'clue', playerId: 'p1', card: m.players[0].hand[0], clue: '   ' }));
    bad(() => apply(m, { type: 'clue', playerId: 'p1', card: m.players[0].hand[0], clue: 'x'.repeat(121) }));
  });
  it('cada um escolhe uma vez, na sua vez, e não muda depois', () => {
    const m = apply(base(), { type: 'clue', playerId: 'p1', card: base().players[0].hand[0], clue: 'x' });
    bad(() => apply(m, { type: 'pick', playerId: 'p1', card: m.players[0].hand[0] }));
    bad(() => apply(m, { type: 'pick', playerId: 'p3', card: m.players[2].hand[0] }));
    const k = apply(m, { type: 'pick', playerId: 'p2', card: m.players[1].hand[0] });
    bad(() => apply(k, { type: 'pick', playerId: 'p2', card: k.players[1].hand[0] }));
  });
  it('votação: narrador não vota, ninguém vota em si nem duas vezes', () => {
    const m = toVote(base()), card = m.round.narratorCard!;
    bad(() => apply(m, { type: 'vote', playerId: 'p1', card }));
    bad(() => apply(m, { type: 'vote', playerId: 'p2', card: m.round.picks.p2 }));
    bad(() => apply(m, { type: 'vote', playerId: 'p2', card: m.deck[0] }));
    const k = apply(m, { type: 'vote', playerId: 'p2', card });
    bad(() => apply(k, { type: 'vote', playerId: 'p2', card }));
    bad(() => apply(k, { type: 'next' }));
  });
  it('a posição da carta do narrador na mesa é aleatória', () => {
    const seen = new Set(Array.from({ length: 80 }, (_, s) => { const m = toVote(createMatch(people(4), cfg(), s)); return m.round.table.indexOf(m.round.narratorCard!); }));
    expect(seen.size).toBe(4);
  });
  it('se a IA falhar, o próximo humano assume a rodada', () => {
    const m = apply(createMatch(people(3), cfg({ narrator: 'ai' }), 1), { type: 'aiToHuman' });
    expect(m.phase).toBe('narrate'); expect(narratorId(m.round)).toBe('p1');
    const done = voteWith(toVote(m), 1); expect(done.players[0].score).toBe(3);
  });
  it('a visão individual não entrega segredos antes do fim da votação', () => {
    const m = toVote(base()), v = viewFor(m, 'p2'), text = JSON.stringify(v);
    expect(v.reveal).toBeNull();
    expect(text).not.toContain('narratorCard'); expect(text).not.toContain('picks');
    for (const c of m.players[2].hand) expect(text).not.toContain(`"${c}"`);
    expect(viewFor(voteWith(m, 1), 'p2').reveal!.narratorCard).toBe(m.round.narratorCard);
    expect(ownerOf(m.round, m.round.narratorCard!)).toBe('p1');
  });
});

describe('jogadores IA', () => {
  const mixed = (n: number, bots: number[]) => people(n).map((p, i) => ({ ...p, ai: bots.includes(i) }));
  it('exige ao menos uma pessoa', () => expect(() => createMatch(mixed(3, [0, 1, 2]), cfg(), 1)).toThrow(RuleError));
  it('agem depois das pessoas, narram e pontuam', () => {
    for (const n of COUNTS) {
      let m = createMatch(mixed(n, [0, 2]), cfg({ rounds: n }), n); const seen: string[] = [];
      while (m.phase !== 'final') { seen.push(narratorId(m.round)!); m = toVote(m); expect(m.round.queue.map((id) => +!!m.players.find((p) => p.id === id)!.ai)).toEqual([...m.round.queue.map((id) => +!!m.players.find((p) => p.id === id)!.ai)].sort()); m = apply(voteWith(m, 1), { type: 'next' }); }
      expect(seen).toContain('p1'); expect(m.players[0].score).toBeGreaterThan(0);
    }
  });
  it('se a IA não conseguir narrar, a próxima pessoa assume', () => {
    const m = apply(createMatch(mixed(4, [0, 1]), cfg(), 1), { type: 'aiToHuman' });
    expect(narratorId(m.round)).toBe('p3');
    expect(() => apply(m, { type: 'aiToHuman' })).toThrow(RuleError);
  });
});

describe('estatísticas', () => {
  it('refletem o que aconteceu', () => {
    let m = createMatch(people(4), cfg({ rounds: 1 }), 9);
    m = toVote(m);
    const { narratorCard, picks } = m.round;
    m = apply(m, { type: 'vote', playerId: 'p2', card: narratorCard! });
    m = apply(m, { type: 'vote', playerId: 'p3', card: picks.p2 });
    m = apply(m, { type: 'vote', playerId: 'p4', card: picks.p2 });
    m = apply(m, { type: 'next' });
    const by = Object.fromEntries(awards(m).map((a) => [a.key, a]));
    expect(by.acertou.winners).toEqual(['p2']); expect(by.enganou.winners).toEqual(['p2']); expect(by.votos.winners).toEqual(['p2']);
    expect(by.intuitivo.winners).toEqual(['p2']); expect(by.dificil.winners).toEqual(['p1']); expect(by.dificil.detail).toContain('67%');
    expect(by.criativo.winners).toEqual(['p1']);
  });
  it('sem narrador humano, não há "mais difícil de entender"', () => {
    const m = apply(voteWith(toVote(createMatch(people(3), cfg({ narrator: 'ai', rounds: 1 }), 2)), 1), { type: 'next' });
    expect(awards(m).some((a) => a.key === 'dificil')).toBe(false);
  });
});
