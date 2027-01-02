import { describe, expect, it } from 'vitest';
import { CITIES, ROUTES, ROUTE_POINTS } from '../src/game/map';
import { TICKETS } from '../src/game/tickets';
import { isConnected, longestPath } from '../src/game/graph';
import {
  applyAction, computeResults, createGame, handSize, paymentOptions, routeBlockReason, ticketDone,
  COLOR_CARDS, LOCO_CARDS, WAGONS,
} from '../src/game/engine';
import { botAction } from '../src/game/bot';
import { ALL_CARDS, type Action, type Card, type GameState, type Hand, type PlayerConfig } from '../src/game/types';

const COLORS = ['#c00', '#00c', '#0a0', '#cc0', '#909'];
const players = (n: number, isBot = true): PlayerConfig[] =>
  Array.from({ length: n }, (_, i) => ({ name: `J${i + 1}`, color: COLORS[i], isBot }));

const must = (s: GameState, a: Action) => {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.state;
};
const err = (s: GameState, a: Action) => {
  const r = applyAction(s, a);
  expect(r.ok).toBe(false);
  return r.ok ? '' : r.error;
};
/** partida já passada a fase de escolha de objetivos */
function started(n: number, seed = 1) {
  let s = createGame(players(n, false), seed);
  while (s.phase === 'setup') s = must(s, { type: 'keepTickets', keep: s.offer.slice(0, 2) });
  return s;
}
const hand = (partial: Partial<Hand>): Hand =>
  ({ ...Object.fromEntries(ALL_CARDS.map((c) => [c, 0])), ...partial }) as Hand;
const route = (a: string, b: string) => {
  const ids = [a, b].map((n) => CITIES.find((c) => c.name === n)!.id);
  return ROUTES.filter((r) => ids.includes(r.a) && ids.includes(r.b));
};

function checkInvariants(s: GameState) {
  const total: Record<string, number> = {};
  const count = (c: Card, n = 1) => (total[c] = (total[c] ?? 0) + n);
  [...s.deck, ...s.discard, ...s.market].forEach((c) => count(c));
  s.players.forEach((p) => ALL_CARDS.forEach((c) => count(c, p.hand[c])));
  for (const c of ALL_CARDS) expect(total[c]).toBe(c === 'loco' ? LOCO_CARDS : COLOR_CARDS);

  const tickets = [...s.ticketDeck, ...s.offer, ...s.players.flatMap((p) => p.tickets)];
  expect(tickets.length).toBe(TICKETS.length);
  expect(new Set(tickets).size).toBe(TICKETS.length);

  s.players.forEach((p, i) => {
    const mine = ROUTES.filter((r) => s.claimed[r.id] === i);
    expect(p.wagons).toBe(WAGONS - mine.reduce((n, r) => n + r.length, 0));
    expect(p.wagons).toBeGreaterThanOrEqual(0);
    expect(p.routePoints).toBe(mine.reduce((n, r) => n + ROUTE_POINTS[r.length], 0));
    for (const r of mine) {
      if (r.twin === null) continue;
      expect(s.claimed[r.twin]).not.toBe(i);
      if (s.players.length <= 3) expect(s.claimed[r.twin]).toBeUndefined();
    }
  });
}

describe('mapa e objetivos', () => {
  it('tem 40+ cidades, 40+ objetivos distintos e todas as cores', () => {
    expect(CITIES.length).toBeGreaterThanOrEqual(40);
    expect(TICKETS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(TICKETS.map((t) => [t.a, t.b].sort().join('-'))).size).toBe(TICKETS.length);
    expect(ROUTES.some((r) => r.twin !== null)).toBe(true);
    expect(ROUTES.some((r) => r.color === 'gray')).toBe(true);
    expect(new Set(ROUTES.map((r) => r.length))).toEqual(new Set([1, 2, 3, 4, 5, 6]));
    for (const t of TICKETS) expect(Number.isFinite(t.points)).toBe(true);
  });
});

describe('compra de cartas', () => {
  it('permite duas compras e passa a vez', () => {
    let s = started(2);
    s = must(s, { type: 'drawDeck' });
    expect(s.phase).toBe('drawing');
    expect(err(s, { type: 'drawTickets' })).toMatch(/única ação/);
    s = must(s, { type: 'drawDeck' });
    expect(s.current).toBe(1);
    expect(handSize(s.players[0].hand)).toBe(6);
    checkInvariants(s);
  });
  it('locomotiva aberta consome a ação inteira e não pode ser a segunda', () => {
    const s = started(2);
    s.market = ['loco', 'red', 'red', 'blue', 'blue'];
    const one = must(s, { type: 'drawMarket', index: 0 });
    expect(one.current).toBe(1);
    const two = must(s, { type: 'drawMarket', index: 1 });
    two.market = ['loco', 'red', 'red', 'blue', 'blue'];
    expect(err(two, { type: 'drawMarket', index: 0 })).toMatch(/locomotiva/i);
  });
  it('troca a mesa quando há 3 locomotivas', () => {
    const s = started(2);
    s.market = ['loco', 'loco', 'red', 'blue', 'green'];
    s.deck.push('red', 'blue', 'green', 'yellow', 'pink', 'loco'); // reposição é uma locomotiva
    const next = must(s, { type: 'drawMarket', index: 2 });
    expect(next.market).toHaveLength(5);
    expect(next.market.filter((c) => c === 'loco').length).toBeLessThan(3);
    expect(next.log.some((l) => l.text.includes('Três locomotivas'))).toBe(true);
  });
  it('embaralha o descarte quando o baralho acaba', () => {
    const s = started(2);
    s.discard = s.deck;
    s.deck = [];
    const next = must(s, { type: 'drawDeck' });
    expect(next.discard).toHaveLength(0);
    checkInvariants(next);
  });
  it('rejeita ação repetida (clique duplo)', () => {
    const s = started(2);
    const first = applyAction(s, { type: 'drawDeck' }, s.version);
    expect(first.ok).toBe(true);
    if (first.ok) expect(applyAction(first.state, { type: 'drawDeck' }, s.version).ok).toBe(false);
  });
});

describe('conquista de rotas', () => {
  it('aceita 4 azuis ou 3 azuis + 1 locomotiva; recusa combinações erradas', () => {
    const blue4 = { id: 999, a: 0, b: 1, length: 4, color: 'blue' as const, twin: null };
    expect(paymentOptions(hand({ blue: 4 }), blue4)).toHaveLength(1);
    expect(paymentOptions(hand({ blue: 3, loco: 1 }), blue4)).toEqual([{ color: 'blue', colorCards: 3, locos: 1 }]);
    expect(paymentOptions(hand({ blue: 3, red: 5 }), blue4)).toHaveLength(0);
  });
  it('rota cinza aceita um único conjunto de cor', () => {
    const gray = { id: 999, a: 0, b: 1, length: 3, color: 'gray' as const, twin: null };
    expect(paymentOptions(hand({ red: 2, blue: 1 }), gray)).toHaveLength(0);
    expect(paymentOptions(hand({ red: 3 }), gray)[0].color).toBe('red');
    expect(paymentOptions(hand({ loco: 3 }), gray).some((o) => o.color === 'loco')).toBe(true);
  });
  it('descarta, pontua, gasta vagões e bloqueia a rota', () => {
    const s = started(2);
    const r = ROUTES.find((x) => x.twin === null && x.color === 'black')!;
    const before = s.players[0].hand.black;
    s.deck.splice(0, r.length);
    s.players[0].hand.black = before + r.length;
    const next = must(s, { type: 'claim', routeId: r.id, color: 'black', locos: 0 });
    expect(next.players[0].hand.black).toBe(before);
    expect(next.players[0].wagons).toBe(WAGONS - r.length);
    expect(next.players[0].routePoints).toBe(ROUTE_POINTS[r.length]);
    expect(next.current).toBe(1);
    expect(err(next, { type: 'claim', routeId: r.id, color: 'black', locos: 0 })).toMatch(/ocupada/);
    expect(err(s, { type: 'claim', routeId: r.id, color: 'red', locos: 0 })).toMatch(/inválida/);
  });
  it('rota dupla: fecha a outra via com 2–3 jogadores e libera com 4–5', () => {
    const [x, y] = route('Vale Verde', 'Baía das Garças');
    for (const n of [2, 3, 4, 5]) {
      const s = started(n);
      s.claimed[x.id] = 0;
      expect(routeBlockReason(s, y, 1) === null).toBe(n >= 4);
      expect(routeBlockReason(s, y, 0)).not.toBeNull();
    }
  });
});

describe('objetivos, sequência e encerramento', () => {
  it('no início exige manter 2; depois, 1', () => {
    let s = createGame(players(2, false), 5);
    expect(s.offer).toHaveLength(3);
    expect(err(s, { type: 'keepTickets', keep: [s.offer[0]] })).toMatch(/2/);
    s = started(2, 5);
    s = must(s, { type: 'drawTickets' });
    expect(err(s, { type: 'keepTickets', keep: [] })).toMatch(/1/);
    s = must(s, { type: 'keepTickets', keep: [s.offer[0]] });
    expect(s.players[0].tickets).toHaveLength(3);
    checkInvariants(s);
  });
  it('conexão usa só as rotas do próprio jogador', () => {
    const s = started(2);
    const ticket = TICKETS.find((t) => t.points <= 6)!;
    s.players[0].tickets = [ticket.id];
    expect(ticketDone(s, 0, ticket.id)).toBe(false);
    ROUTES.forEach((r) => (s.claimed[r.id] = 0));
    expect(ticketDone(s, 0, ticket.id)).toBe(true);
    expect(ticketDone(s, 1, ticket.id)).toBe(false);
    expect(isConnected([], 0, 0)).toBe(true);
  });
  it('calcula a maior trilha com ciclo e ramificação', () => {
    const r = (id: number, a: number, b: number, length: number) => ({ id, a, b, length, color: 'gray' as const, twin: null });
    // triângulo 0-1-2 mais cauda 0-3
    expect(longestPath([r(0, 0, 1, 2), r(1, 1, 2, 2), r(2, 2, 0, 2), r(3, 0, 3, 5)])).toBe(11);
    // estrela: só dois braços
    expect(longestPath([r(0, 0, 1, 2), r(1, 0, 2, 3), r(2, 0, 3, 4)])).toBe(7);
  });
  it('soma concluídos, desconta falhos e dá bônus a todos os empatados', () => {
    const s = started(2);
    const [a] = route('Porto Azul', 'Farol do Norte');
    const b = ROUTES.find((x) => x.length === a.length && x.a !== a.a && x.b !== a.b && x.id > 20)!;
    s.claimed = { [a.id]: 0, [b.id]: 1 };
    const res = computeResults(s);
    expect(res.every((x) => x.longestBonus === 10)).toBe(true);
    for (const x of res) {
      const p = s.players[x.player];
      const all = p.tickets.reduce((n, id) => n + TICKETS[id].points, 0);
      expect(x.penalty).toBe(all - x.ticketPoints);
      expect(x.total).toBe(x.routePoints + x.ticketPoints - x.penalty + 10);
    }
  });
  it('última rodada: todos, inclusive quem ativou, jogam mais uma vez', () => {
    let s = started(3);
    s.players[0].wagons = 2;
    s = must(s, { type: 'drawDeck' });
    s = must(s, { type: 'drawDeck' });
    expect(s.finalTurns).toBe(3);
    const order: number[] = [];
    while (s.phase !== 'over') {
      order.push(s.current);
      s = must(s, { type: 'drawDeck' });
      s = must(s, { type: 'drawDeck' });
    }
    expect(order).toEqual([1, 2, 0]);
    expect(applyAction(s, { type: 'drawDeck' }).ok).toBe(false);
  });
});

describe('partidas completas entre bots', () => {
  for (const n of [2, 3, 4, 5]) {
    it(`${n} jogadores, 25 partidas`, () => {
      let done = 0, tickets = 0, byWagons = 0, turns = 0, winnerTotal = 0;
      for (let seed = 1; seed <= 25; seed++) {
        let s = createGame(players(n), seed * 7919 + n);
        let steps = 0;
        while (s.phase !== 'over') {
          s = must(s, botAction(s));
          if (++steps % 25 === 0) checkInvariants(s);
          expect(steps).toBeLessThan(2000);
        }
        checkInvariants(s);
        const res = computeResults(s);
        expect(res).toHaveLength(n);
        for (const r of res) {
          done += r.completed.length;
          tickets += r.completed.length + r.failed.length;
        }
        winnerTotal += res[0].total;
        turns += s.turnNumber / n;
        if (s.lastRoundBy !== null) byWagons++;
      }
      console.log(`${n}j: objetivos cumpridos ${((100 * done) / tickets).toFixed(0)}%, fim por vagões ${byWagons}/25, ` +
        `rodadas ${(turns / 25).toFixed(0)}, média do vencedor ${(winnerTotal / 25).toFixed(0)}`);
      expect(byWagons).toBeGreaterThanOrEqual(23);
      expect(done / tickets).toBeGreaterThan(0.55);
    });
  }
});
