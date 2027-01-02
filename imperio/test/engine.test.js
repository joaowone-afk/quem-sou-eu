import { describe, it, expect } from 'vitest';
import { createGame, apply, actorId, GameError } from '../src/engine/engine.js';
import { BOARD, GROUPS, PROPERTY_INDEXES, groupMembers } from '../src/engine/board.js';
import { CARDS } from '../src/engine/cards.js';
import { rentOf, netWorth, ranking, loanLimit } from '../src/engine/finance.js';

const game = (n = 2, opts = {}) => createGame({
  players: Array.from({ length: n }, (_, i) => ({ name: `J${i + 1}`, ai: opts.ai?.[i] || false })), seed: 7, maxRounds: 0, ...opts,
});
/** Coloca o jogador da vez para parar em `index` e resolve a chegada. */
const landOn = (s, index, from = index - 1) => {
  const c = structuredClone(s);
  c.players[c.turn].pos = from;
  c.move = { from, to: index, steps: (index - from + 40) % 40, dir: 1, jail: false };
  c.phase = 'moving';
  return apply(c, { type: 'LAND' });
};
const own = (s, pid, list, extra = {}) => list.forEach((i) => Object.assign(s.props[i], { owner: pid, ...extra }));
const withCard = (s, deck, title) => {
  const c = structuredClone(s);
  c.phase = 'card';
  c.card = { deck, index: CARDS[deck].findIndex((x) => x.title === title) };
  expect(c.card.index).toBeGreaterThanOrEqual(0);
  return apply(c, { type: 'ACK_CARD' });
};
const balanced = (s) => s.players.reduce((n, p) => n + p.cash, 0) === s.bankPaid;

describe('tabuleiro', () => {
  it('tem 40 casas, todas as categorias e aluguel crescente', () => {
    expect(BOARD).toHaveLength(40);
    for (const g of Object.keys(GROUPS)) expect(groupMembers(g).length).toBeGreaterThanOrEqual(2);
    for (const t of ['sorte', 'azar', 'imposto', 'prisao', 'partida', 'investimento', 'leilao', 'evento', 'detido']) {
      expect(BOARD.some((b) => b.type === t)).toBe(true);
    }
    for (const i of PROPERTY_INDEXES) {
      const r = BOARD[i].rents;
      if (r) { expect(r).toHaveLength(6); expect([...r].sort((a, b) => a - b)).toEqual(r); }
    }
  });
});

describe('turnos e movimento', () => {
  it('começa com R$ 15.000 e aceita só de 2 a 6 jogadores', () => {
    expect(game(6).players.every((p) => p.cash === 15000)).toBe(true);
    expect(() => game(1)).toThrow(GameError);
    expect(() => game(7)).toThrow(GameError);
  });
  it('dados de 1 a 6 movem a soma exata', () => {
    let s = game();
    for (let i = 0; i < 300; i++) {
      s = { ...s, phase: 'roll', rng: i * 977, doubles: 0 };
      const r = apply(s, { type: 'ROLL' });
      expect(r.dice.every((d) => d >= 1 && d <= 6)).toBe(true);
      expect(r.move.steps).toBe(r.dice[0] + r.dice[1]);
    }
  });
  it('paga R$ 2.000 ao passar e ao parar na Partida', () => {
    expect(landOn(game(), 10, 35).players[0].cash).toBe(17000);
    expect(landOn(game(), 0, 35).players[0].cash).toBe(17000);
    expect(landOn(game(), 10, 5).players[0].cash).toBe(15000);
  });
  it('três duplas seguidas levam à prisão', () => {
    const s = game();
    s.doubles = 2;
    for (let r = 0; ; r++) {
      const n = apply({ ...s, rng: r }, { type: 'ROLL' });
      if (n.dice[0] === n.dice[1]) { expect(n.move.jail).toBe(true); expect(apply(n, { type: 'LAND' }).players[0].jail).toBe(1); break; }
    }
  });
  it('rejeita ação fora de hora ou de outro jogador', () => {
    const s = game();
    expect(() => apply(s, { type: 'BUY' })).toThrow(GameError);
    expect(() => apply(s, { type: 'END_TURN' })).toThrow(GameError);
    expect(() => apply(s, { type: 'ROLL', player: 1 })).toThrow('Não é a sua vez');
    expect(() => apply(s, { type: 'XYZ' })).toThrow(GameError);
  });
  it('não altera o estado original', () => {
    const s = game();
    const copy = structuredClone(s);
    apply(s, { type: 'ROLL' });
    expect(s).toEqual(copy);
  });
});

describe('prisão', () => {
  const jailed = (turns = 1) => { const s = game(); Object.assign(s.players[0], { pos: 10, jail: turns }); return s; };
  it('casa 30 prende sem pagar salário', () => {
    let s = landOn(game(), 30);
    s = apply(s, { type: 'LAND' });
    expect(s.players[0]).toMatchObject({ pos: 10, jail: 1, cash: 15000 });
    expect(s.phase).toBe('end');
  });
  it('sai com fiança ou habeas corpus', () => {
    expect(apply(jailed(), { type: 'PAY_JAIL' }).players[0]).toMatchObject({ jail: 0, cash: 14500 });
    const s = jailed();
    expect(() => apply(s, { type: 'USE_JAIL_CARD' })).toThrow(GameError);
    s.players[0].jailCards = 1;
    expect(apply(s, { type: 'USE_JAIL_CARD' }).players[0]).toMatchObject({ jail: 0, jailCards: 0 });
  });
  it('na terceira tentativa sem dupla paga e anda', () => {
    for (let r = 0; ; r++) {
      const n = apply({ ...jailed(3), rng: r }, { type: 'ROLL' });
      if (n.dice[0] !== n.dice[1]) { expect(n.players[0]).toMatchObject({ jail: 0, cash: 14500 }); expect(n.phase).toBe('moving'); break; }
    }
  });
});

describe('propriedades', () => {
  it('compra e cobra aluguel', () => {
    let s = apply(landOn(game(), 39), { type: 'BUY' });
    expect(s.players[0].cash).toBe(10800);
    s = landOn(apply(s, { type: 'END_TURN' }), 39);
    expect(s.players.map((p) => p.cash)).toEqual([11320, 14480]);
    expect(balanced(s)).toBe(true);
  });
  it('aluguel: categoria completa dobra, construções e mercado multiplicam', () => {
    const s = game();
    own(s, 0, [1]);
    expect(rentOf(s, 1)).toBe(40);
    own(s, 0, [3]);
    expect(rentOf(s, 1)).toBe(80);
    s.props[1].level = 5;
    expect(rentOf(s, 1)).toBe(4200);
    s.market = { mult: 1.5 };
    s.props[1].boost = 0.5;
    expect(rentOf(s, 1)).toBe(9450);
  });
  it('transportes e empresas', () => {
    const s = game();
    own(s, 0, [5]); expect(rentOf(s, 5)).toBe(250);
    own(s, 0, [15, 25]); expect(rentOf(s, 5)).toBe(1000);
    own(s, 0, [35]); expect(rentOf(s, 35)).toBe(2000);
    own(s, 0, [12]); expect(rentOf(s, 12, 9)).toBe(360);
    own(s, 0, [28]); expect(rentOf(s, 12, 9)).toBe(900);
    s.props[12].level = 1; expect(rentOf(s, 12, 9)).toBe(1800);
  });
  it('construção exige categoria completa, uniforme e sem hipoteca', () => {
    let s = game();
    own(s, 0, [1]);
    expect(() => apply(s, { type: 'BUILD', prop: 1 })).toThrow('Complete');
    own(s, 0, [3]);
    s = apply(s, { type: 'BUILD', prop: 1 });
    expect(s.players[0].cash).toBe(14500);
    expect(() => apply(s, { type: 'BUILD', prop: 1 })).toThrow('por igual');
    expect(() => apply(s, { type: 'MORTGAGE', prop: 3 })).toThrow('construções');
    expect(() => apply(s, { type: 'SELL_PROPERTY', prop: 3 })).toThrow('construções');
    for (const i of [3, 1, 3, 1, 3, 1, 3, 1, 3]) s = apply(s, { type: 'BUILD', prop: i });
    expect(s.props[1].level).toBe(5);
    expect(() => apply(s, { type: 'BUILD', prop: 1 })).toThrow('máximo');
    s = apply(s, { type: 'SELL_BUILDING', prop: 1 });
    expect(s.players[0].cash).toBe(15000 - 5000 + 250);
  });
  it('hipoteca: recebe 50%, não cobra aluguel, quita por 55%', () => {
    let s = game();
    own(s, 0, [39]);
    s = apply(s, { type: 'MORTGAGE', prop: 39 });
    expect(s.players[0].cash).toBe(17100);
    expect(netWorth(s, 0)).toBe(17100 + 4200 - 2310);
    const v = structuredClone(s); v.turn = 1;
    expect(landOn(v, 39).players[1].cash).toBe(15000);
    expect(apply(s, { type: 'UNMORTGAGE', prop: 39 }).players[0].cash).toBe(14790);
    expect(apply(s, { type: 'SELL_PROPERTY', prop: 39 }).players[0].cash).toBe(17100 + 2940 - 2310);
  });
});

describe('leilão', () => {
  it('recusar a compra abre leilão; vence o maior lance', () => {
    let s = apply(landOn(game(3), 39), { type: 'DECLINE' });
    expect(s.phase).toBe('auction');
    s = apply(s, { type: 'BID', amount: 1000, player: 0 });
    expect(() => apply(s, { type: 'BID', amount: 1000 })).toThrow('superar');
    expect(() => apply(s, { type: 'BID', amount: 99900 })).toThrow('insuficiente');
    s = apply(s, { type: 'BID', amount: 1500, player: 1 });
    s = apply(s, { type: 'PASS', player: 2 });
    s = apply(s, { type: 'PASS', player: 0 });
    expect(s.props[39].owner).toBe(1);
    expect(s.players[1].cash).toBe(13500);
    expect(s.phase).toBe('end');
  });
  it('sem lances, a propriedade continua livre', () => {
    let s = apply(landOn(game(), 39), { type: 'DECLINE' });
    s = apply(apply(s, { type: 'PASS' }), { type: 'PASS' });
    expect(s.props[39].owner).toBe(null);
    expect(s.phase).toBe('end');
  });
  it('o último ativo ainda pode dar lance se ninguém deu', () => {
    let s = apply(landOn(game(), 39), { type: 'DECLINE' });
    s = apply(s, { type: 'PASS' });
    expect(actorId(s)).toBe(1);
    s = apply(s, { type: 'BID', amount: 100 });
    expect(s.props[39].owner).toBe(1);
  });
  it('a casa Leilão sorteia uma propriedade livre', () => {
    const s = landOn(game(), 20);
    expect(s.phase).toBe('auction');
    expect(s.props[s.auction.prop].owner).toBe(null);
  });
});

describe('cartas', () => {
  it('exemplos pedidos', () => {
    const cash = (d, t, n = 0) => withCard(game(3), d, t).players[n].cash;
    expect(cash('sorte', 'Loteria!')).toBe(20000);
    expect(cash('sorte', 'Herança')).toBe(19000);
    expect(cash('sorte', 'Investidor anjo')).toBe(18000);
    expect(cash('azar', 'Processo')).toBe(12500);
    expect(withCard(game(3), 'evento', 'Crise econômica').players.map((p) => p.cash)).toEqual([14000, 14000, 14000]);
    expect(withCard(game(3), 'sorte', 'Aniversário').players.map((p) => p.cash)).toEqual([16000, 14500, 14500]);
    const s = game(); own(s, 0, [1, 3]);
    expect(withCard(s, 'evento', 'Mercado aquecido').players[0].cash).toBe(15600);
    const v = withCard(s, 'sorte', 'Bairro da moda');
    expect(v.props[1].boost + v.props[3].boost).toBe(0.5);
  });
  it('todas as cartas são aplicáveis e mantêm o caixa fechado', () => {
    for (const d of Object.keys(CARDS)) for (const card of CARDS[d]) {
      const s = game(4); own(s, 0, [1, 3, 5]); s.props[1].level = 1; s.players[0].pos = 7;
      expect(balanced(withCard(s, d, card.title)), card.title).toBe(true);
    }
  });
  it('crise com vários devedores cria uma dívida para cada um', () => {
    const s = game(3);
    s.players.forEach((p) => { s.bankPaid -= p.cash - 300; p.cash = 300; });
    own(s, 0, [39]); own(s, 1, [37]);
    let n = withCard(s, 'evento', 'Crise econômica');
    expect(n.debts.map((d) => d.player)).toEqual([0, 1, 2]);
    expect(() => apply(n, { type: 'END_TURN' })).toThrow(GameError);
    n = apply(apply(n, { type: 'MORTGAGE', prop: 39 }), { type: 'PAY_DEBT' });
    expect(actorId(n)).toBe(1);
    n = apply(apply(n, { type: 'MORTGAGE', prop: 37 }), { type: 'PAY_DEBT' });
    n = apply(n, { type: 'BANKRUPT' });
    expect(n.players[2].bankrupt).toBe(true);
    expect(n.turn).toBe(0);
    expect(balanced(n)).toBe(true);
  });
});

describe('banco e investimentos', () => {
  it('empréstimo respeita limite e cobra 10% na Partida', () => {
    let s = game();
    expect(loanLimit(s, 0)).toBe(2000);
    expect(() => apply(s, { type: 'LOAN', amount: 3000 })).toThrow('limite');
    s = apply(s, { type: 'LOAN', amount: 2000 });
    expect(netWorth(s, 0)).toBe(15000);
    const lap = landOn(s, 0, 39);
    expect(lap.players[0].cash).toBe(17000 + 2000 - 200);
    expect(apply(s, { type: 'REPAY', amount: 2000 }).players[0]).toMatchObject({ loan: 0, cash: 15000 });
    expect(() => apply(s, { type: 'REPAY', amount: 3000 })).toThrow(GameError);
  });
  it('renda fixa volta com 25% na volta seguinte', () => {
    let s = apply(landOn(game(), 22), { type: 'INVEST', kind: 'fixa', amount: 2000 });
    expect(s.players[0].cash).toBe(13000);
    expect(netWorth(s, 0)).toBe(15000);
    s = landOn(s, 0, 39);
    expect(s.players[0]).toMatchObject({ cash: 13000 + 2000 + 2500, invested: 0 });
  });
  it('recusa investimento sem saldo', () => {
    const s = landOn(game(), 22); s.players[0].cash = 900;
    expect(() => apply(s, { type: 'INVEST', kind: 'acoes', amount: 1000 })).toThrow('insuficiente');
  });
  it('recusa valores negativos, quebrados e NaN', () => {
    const s = landOn(game(), 20);
    for (const amount of [-100, 0, 150, 100.5, NaN, Infinity, '500']) expect(() => apply(s, { type: 'BID', amount })).toThrow(GameError);
  });
});

describe('negociação', () => {
  const base = () => { const s = game(3); own(s, 0, [1]); own(s, 1, [3, 39]); return s; };
  it('troca propriedades, dinheiro e isenção', () => {
    let s = apply(base(), { type: 'PROPOSE', to: 1, give: [1], get: [39], giveCash: 3000, getImmunity: 2 });
    expect(actorId(s)).toBe(1);
    expect(() => apply(s, { type: 'ROLL' })).toThrow(GameError);
    s = apply(s, { type: 'ACCEPT', player: 1 });
    expect([s.props[1].owner, s.props[39].owner]).toEqual([1, 0]);
    expect(s.players.map((p) => p.cash)).toEqual([12000, 18000, 15000]);
    expect(landOn(s, 3).players[0].cash).toBe(12000); // isento
    s.round = 4;
    expect(landOn(s, 3).players[0].cash).toBe(11880); // categoria completa: 60 × 2
  });
  it('contraproposta inverte os papéis; recusa não muda nada', () => {
    let s = apply(base(), { type: 'PROPOSE', to: 1, get: [3], giveCash: 700 });
    s = apply(s, { type: 'COUNTER', give: [3], getCash: 1500 });
    expect(actorId(s)).toBe(0);
    const ok = apply(s, { type: 'ACCEPT' });
    expect(ok.props[3].owner).toBe(0);
    expect(ok.players[0].cash).toBe(13500);
    const no = apply(s, { type: 'REJECT' });
    expect(no.props[3].owner).toBe(1);
  });
  it('bloqueia propostas inválidas', () => {
    const s = base();
    const bad = (t) => expect(() => apply(s, { type: 'PROPOSE', to: 1, ...t })).toThrow(GameError);
    bad({}); bad({ give: [3] }); bad({ get: [1] }); bad({ giveCash: 99999 }); bad({ getCash: -5 }); bad({ to: 0, giveCash: 5 }); bad({ give: [1, 1] }); bad({ to: 9, giveCash: 5 });
    own(s, 0, [1, 3]); s.props[1].level = 1;
    bad({ give: [3] });
  });
});

describe('falência e fim de jogo', () => {
  it('falido entrega bens ao credor e o último vence', () => {
    let s = game(2);
    own(s, 1, [37, 39], { level: 5 }); own(s, 0, [1, 5]);
    s.players[0].cash = 1000; s.bankPaid -= 14000;
    s = landOn(s, 39);
    expect(s.debts).toHaveLength(1);
    expect(() => apply(s, { type: 'PAY_DEBT' })).toThrow('insuficiente');
    s = apply(s, { type: 'BANKRUPT' });
    expect(s.phase).toBe('over');
    expect(s.result).toMatchObject({ champion: 1, reason: 'falencia' });
    expect(s.props[1].owner).toBe(1);
    expect(s.players.map((p) => p.cash)).toEqual([0, 16000]);
    expect(balanced(s)).toBe(true);
    expect(() => apply(s, { type: 'ROLL' })).toThrow('terminou');
  });
  it('limite de rodadas encerra pelo maior patrimônio', () => {
    let s = game(2, { maxRounds: 1 });
    own(s, 1, [39]);
    s.phase = 'end';
    s = apply(s, { type: 'END_TURN' });
    expect(s.turn).toBe(1);
    s.phase = 'end';
    s = apply(s, { type: 'END_TURN' });
    expect(s.result).toMatchObject({ champion: 1, reason: 'rodadas' });
    expect(ranking(s).map((r) => r.id)).toEqual([1, 0]);
  });
});
