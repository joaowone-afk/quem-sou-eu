// Motor do jogo: máquina de estados pura e serializável.
// apply(state, action) devolve um novo estado ou lança GameError se a ação for inválida.
import { BOARD, PROPERTY_INDEXES, JAIL, buildCost, levelName } from './board.js';
import { RULES, INVESTMENTS, INVEST_AMOUNTS, money } from './rules.js';
import { CARDS } from './cards.js';
import {
  why, rentOf, hasImmunity, netWorth, ownedBy, loanAvailable, mortgageValue, unmortgageCost,
  saleValue, buildingRefund, ranking,
} from './finance.js';

export class GameError extends Error {}
const need = (condition, message) => { if (!condition) throw new GameError(message); };
const isAmount = (n) => Number.isInteger(n) && n >= 0;

// ---------- Aleatoriedade com semente (guardada no estado) ----------
function random(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const die = (s) => 1 + Math.floor(random(s) * 6);
const pick = (s, list) => list[Math.floor(random(s) * list.length)];
function shuffled(s, length) {
  const a = Array.from({ length }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Criação ----------
export function createGame({ players, maxRounds = 30, auctionOnDecline = true, seed = Date.now() }) {
  need(players.length >= 2 && players.length <= 6, 'O jogo aceita de 2 a 6 jogadores.');
  const s = {
    version: 1,
    seq: 0,
    rng: seed | 0,
    config: { maxRounds, auctionOnDecline },
    round: 1,
    turn: 0,
    phase: 'roll', // roll | moving | buy | card | invest | auction | end | over
    players: players.map((p, id) => ({
      id, name: p.name, character: p.character, pawn: p.pawn, color: p.color, ai: p.ai || false,
      cash: RULES.startCash, pos: 0, jail: 0, jailCards: 0, loan: 0, fixed: [], invested: 0,
      bankrupt: false, bankruptOrder: 0, propsAtEnd: 0, peak: RULES.startCash,
      stats: { rentIn: 0, rentOut: 0, laps: 0 },
    })),
    props: Object.fromEntries(PROPERTY_INDEXES.map((i) => [i, { owner: null, level: 0, mortgaged: false, boost: 0 }])),
    dice: [1, 1],
    doubles: 0,
    rollAgain: false,
    move: null,
    card: null,
    auction: null,
    trade: null,
    tradesThisTurn: 0,
    debts: [],
    deals: [],
    market: null,
    decks: { sorte: [], azar: [], evento: [] },
    bankPaid: RULES.startCash * players.length, // saldo líquido que o banco colocou em jogo
    ledger: [],
    log: [],
    logId: 0,
    fx: [],
    result: null,
  };
  log(s, null, 'O jogo começou! Cada jogador recebeu R$ 15.000.', 'inicio');
  return s;
}

export const current = (s) => s.players[s.turn];
/** Quem deve agir agora. */
export function actorId(s) {
  if (s.trade) return s.trade.to;
  if (s.debts.length) return s.debts[0].player;
  if (s.phase === 'auction') return s.auction.active[s.auction.index];
  return s.turn;
}

// ---------- Banco ----------
function log(s, player, text, kind = 'info') {
  s.log.push({ id: ++s.logId, round: s.round, player, text, kind });
  if (s.log.length > 200) s.log.shift();
}
const fx = (s, kind, data = {}) => s.fx.push({ kind, ...data });

/** Única função que altera saldos. from/to null = banco. */
function transfer(s, from, to, amount, reason) {
  need(isAmount(amount), 'Valor inválido.');
  if (!amount || from === to) return;
  if (from !== null) {
    need(s.players[from].cash >= amount, 'Saldo insuficiente.');
    s.players[from].cash -= amount;
    fx(s, 'money', { player: from, amount: -amount });
  } else s.bankPaid += amount;
  if (to !== null) {
    s.players[to].cash += amount;
    fx(s, 'money', { player: to, amount });
  } else s.bankPaid -= amount;
  s.ledger.push({ round: s.round, from, to, amount, reason });
  if (s.ledger.length > 150) s.ledger.shift();
}

/** Cobrança obrigatória: paga na hora ou vira dívida pendente. */
function charge(s, player, creditor, amount, reason) {
  if (amount <= 0) return;
  if (s.players[player].cash >= amount && !s.debts.some((d) => d.player === player)) {
    settle(s, { player, creditor, amount, reason });
  } else {
    s.debts.push({ player, creditor, amount, reason });
    log(s, player, `não tem saldo para pagar ${money(amount)} (${reason}).`, 'ruim');
  }
}
function settle(s, { player, creditor, amount, reason }) {
  transfer(s, player, creditor, amount, reason);
  if (reason.startsWith('Aluguel') && creditor !== null) {
    s.players[player].stats.rentOut += amount;
    s.players[creditor].stats.rentIn += amount;
  }
}

// ---------- Fluxo do turno ----------
function finishLanding(s) {
  s.phase = s.rollAgain ? 'roll' : 'end';
}

function startMove(s, steps) {
  const p = current(s);
  const from = p.pos;
  s.move = { from, to: (from + steps + 40) % 40, steps: Math.abs(steps), dir: Math.sign(steps), jail: false };
  s.phase = 'moving';
}
function goToJail(s) {
  s.move = { from: current(s).pos, to: JAIL, steps: 0, dir: 0, jail: true };
  s.rollAgain = false;
  s.phase = 'moving';
}

function passStart(s, p) {
  p.stats.laps++;
  transfer(s, null, p.id, RULES.salary, 'Volta completa');
  log(s, p.id, `completou uma volta e recebeu ${money(RULES.salary)}.`, 'bom');
  if (p.fixed.length) {
    const principal = p.fixed.reduce((a, b) => a + b, 0);
    const total = Math.round(principal * (1 + RULES.fixedIncomeRate));
    p.fixed = [];
    p.invested = 0;
    transfer(s, null, p.id, total, 'Resgate de renda fixa');
    log(s, p.id, `resgatou ${money(total)} da renda fixa.`, 'bom');
  }
  if (p.loan) charge(s, p.id, null, Math.round(p.loan * RULES.loanInterest), 'Juros do empréstimo');
}

function land(s) {
  const p = current(s);
  const { from, to, steps, dir, jail } = s.move;
  s.move = null;
  p.pos = to;
  if (jail) {
    p.jail = 1;
    fx(s, 'jail', { player: p.id });
    log(s, p.id, 'foi para a prisão.', 'ruim');
    s.phase = 'end';
    return;
  }
  if (dir > 0 && from + steps >= 40) passStart(s, p);
  const space = BOARD[to];
  finishLanding(s);
  switch (space.type) {
    case 'propriedade': return landOnProperty(s, p, space);
    case 'sorte': case 'azar': case 'evento': {
      const deck = s.decks[space.type];
      if (!deck.length) deck.push(...shuffled(s, CARDS[space.type].length));
      s.card = { deck: space.type, index: deck.pop() };
      s.phase = 'card';
      fx(s, 'card', { deck: space.type });
      return;
    }
    case 'imposto':
      log(s, p.id, `deve ${money(space.amount)} de imposto.`, 'ruim');
      return charge(s, p.id, null, space.amount, space.name);
    case 'investimento': s.phase = 'invest'; return;
    case 'leilao': return randomAuction(s);
    case 'detido': return goToJail(s);
    default:
  }
}

function landOnProperty(s, p, space) {
  const own = s.props[space.index];
  if (own.owner === null) { s.phase = 'buy'; return; }
  if (own.owner === p.id) return;
  const owner = s.players[own.owner];
  if (own.mortgaged) { log(s, p.id, `parou em ${space.name}, que está hipotecada. Sem aluguel.`); return; }
  if (hasImmunity(s, p.id, owner.id)) {
    log(s, p.id, `parou em ${space.name}, mas tem isenção de aluguel com ${owner.name}.`, 'bom');
    return;
  }
  const rent = rentOf(s, space.index, s.dice[0] + s.dice[1]);
  log(s, p.id, `deve ${money(rent)} de aluguel a ${owner.name} por ${space.name}.`, 'aluguel');
  charge(s, p.id, owner.id, rent, `Aluguel: ${space.name}`);
}

function startAuction(s, prop) {
  const order = s.players.map((_, i) => s.players[(s.turn + i) % s.players.length]).filter((p) => !p.bankrupt).map((p) => p.id);
  s.auction = { prop, bid: 0, bidder: null, active: order, index: 0, history: [] };
  s.phase = 'auction';
  fx(s, 'auction');
  log(s, null, `${BOARD[prop].name} foi a leilão.`, 'leilao');
}
function randomAuction(s) {
  const free = PROPERTY_INDEXES.filter((i) => s.props[i].owner === null);
  if (free.length) return startAuction(s, pick(s, free));
  transfer(s, null, s.turn, RULES.noAuctionBonus, 'Comissão do leilão');
  log(s, s.turn, `recebeu ${money(RULES.noAuctionBonus)} de comissão: não há propriedades livres para leiloar.`, 'bom');
}
function auctionStep(s) {
  const a = s.auction;
  const finished = !a.active.length || (a.active.length === 1 && a.bidder === a.active[0]);
  if (!finished) return;
  s.auction = null;
  finishLanding(s);
  if (a.bidder === null) return log(s, null, `Ninguém quis ${BOARD[a.prop].name}.`, 'leilao');
  transfer(s, a.bidder, null, a.bid, `Leilão: ${BOARD[a.prop].name}`);
  s.props[a.prop].owner = a.bidder;
  fx(s, 'buy', { player: a.bidder, prop: a.prop });
  log(s, a.bidder, `arrematou ${BOARD[a.prop].name} por ${money(a.bid)}.`, 'compra');
}

function applyCard(s) {
  const p = current(s);
  const { effect, title } = CARDS[s.card.deck][s.card.index];
  log(s, p.id, `tirou a carta “${title}”.`, 'carta');
  s.card = null;
  finishLanding(s);
  const give = (pid, amount) => (amount >= 0 ? transfer(s, null, pid, amount, title) : charge(s, pid, null, -amount, title));
  const alive = s.players.filter((x) => !x.bankrupt);
  // Ordem dos efeitos coletivos: começa pelo jogador da vez.
  const inOrder = [...alive.filter((x) => x.id >= p.id), ...alive.filter((x) => x.id < p.id)];
  const mine = ownedBy(s, p.id);
  switch (effect.type) {
    case 'dinheiro': give(p.id, effect.amount); break;
    case 'todos': inOrder.forEach((x) => give(x.id, effect.amount)); break;
    case 'receberDeTodos': inOrder.forEach((x) => x.id !== p.id && charge(s, x.id, p.id, effect.amount, title)); break;
    case 'pagarATodos': inOrder.forEach((x) => x.id !== p.id && charge(s, p.id, x.id, effect.amount, title)); break;
    case 'porPropriedade': give(p.id, effect.amount * mine.length); break;
    case 'porConstrucao': give(p.id, effect.amount * mine.reduce((n, i) => n + s.props[i].level, 0)); break;
    case 'maisRico': case 'maisPobre': {
      const sorted = [...alive].sort((a, b) => netWorth(s, b.id) - netWorth(s, a.id));
      const target = effect.type === 'maisRico' ? sorted[0] : sorted.at(-1);
      log(s, target.id, effect.amount > 0 ? `recebe ${money(effect.amount)} do programa.` : `é o mais rico e deve ${money(-effect.amount)}.`, effect.amount > 0 ? 'bom' : 'ruim');
      give(target.id, effect.amount);
      break;
    }
    case 'cartaPrisao': p.jailCards++; break;
    case 'prisao': goToJail(s); break;
    case 'irPara': startMove(s, (effect.index - p.pos + 40) % 40 || 40); break;
    case 'andar': startMove(s, effect.steps); break;
    case 'mercado': s.market = { mult: effect.mult, label: effect.label, until: s.round + effect.rounds }; break;
    case 'leilao': randomAuction(s); break;
    case 'valorizar': {
      const options = mine.filter((i) => s.props[i].boost < RULES.boostMax);
      if (options.length) {
        const i = pick(s, options);
        s.props[i].boost += RULES.boostStep;
        fx(s, 'boost', { prop: i, player: p.id });
        log(s, p.id, `teve ${BOARD[i].name} valorizada: aluguel +50%.`, 'bom');
      } else {
        give(p.id, 1000);
        log(s, p.id, `não tem imóvel para valorizar e recebeu ${money(1000)}.`, 'bom');
      }
      break;
    }
    default: throw new GameError('Carta desconhecida.');
  }
}

function nextTurn(s) {
  const from = s.turn;
  let next = from;
  do next = (next + 1) % s.players.length; while (s.players[next].bankrupt);
  if (next <= from) {
    if (s.config.maxRounds && s.round >= s.config.maxRounds) return finish(s, 'rodadas');
    s.round++;
    s.deals = s.deals.filter((d) => d.until >= s.round);
    if (s.market && s.round > s.market.until) {
      log(s, null, `${s.market.label} chegou ao fim. Aluguéis normalizados.`);
      s.market = null;
    }
  }
  Object.assign(s, { turn: next, phase: 'roll', doubles: 0, rollAgain: false, tradesThisTurn: 0, move: null, card: null });
  fx(s, 'turn', { player: next });
}

function finish(s, reason) {
  s.phase = 'over';
  s.trade = null;
  s.debts = [];
  s.move = null;
  const table = ranking(s);
  s.result = { reason, champion: table[0].id };
  fx(s, 'win', { player: table[0].id });
  log(s, table[0].id, 'venceu a partida!', 'fim');
}

function bankrupt(s, debt) {
  const p = s.players[debt.player];
  const to = debt.creditor;
  const mine = ownedBy(s, p.id);
  p.propsAtEnd = mine.length;
  for (const i of mine) {
    const prop = s.props[i];
    if (prop.level) transfer(s, null, p.id, prop.level * buildingRefund(i), 'Liquidação de construções');
    prop.level = 0;
    prop.owner = to;
    if (to === null) Object.assign(prop, { mortgaged: false, boost: 0 });
  }
  transfer(s, p.id, to, p.cash, 'Falência');
  Object.assign(p, {
    bankrupt: true, bankruptOrder: 1 + s.players.filter((x) => x.bankrupt).length,
    loan: 0, fixed: [], invested: 0, jail: 0, jailCards: 0,
  });
  s.debts = s.debts.filter((d) => d.player !== p.id).map((d) => (d.creditor === p.id ? { ...d, creditor: null } : d));
  s.deals = s.deals.filter((d) => d.owner !== p.id && d.guest !== p.id);
  fx(s, 'bankrupt', { player: p.id });
  log(s, p.id, `faliu! Os bens foram para ${to === null ? 'o banco' : s.players[to].name}.`, 'ruim');
  if (s.players.filter((x) => !x.bankrupt).length === 1) finish(s, 'falencia');
  else afterDebt(s);
}
function afterDebt(s) {
  if (!s.debts.length && current(s).bankrupt) nextTurn(s);
}

// ---------- Negociação ----------
function checkTrade(s, t) {
  const from = s.players[t.from];
  const to = s.players[t.to];
  need(to && from && t.to !== t.from && !to.bankrupt && !from.bankrupt, 'Escolha outro jogador ativo.');
  need(isAmount(t.giveCash) && isAmount(t.getCash), 'Valores em dinheiro inválidos.');
  need([t.giveImmunity, t.getImmunity].every((n) => isAmount(n) && n <= 10), 'Prazo de isenção inválido.');
  need(from.cash >= t.giveCash, `${from.name} não tem esse dinheiro.`);
  need(to.cash >= t.getCash, `${to.name} não tem esse dinheiro.`);
  need(new Set([...t.give, ...t.get]).size === t.give.length + t.get.length, 'Propriedade repetida na proposta.');
  for (const [pid, list] of [[t.from, t.give], [t.to, t.get]]) {
    for (const i of list) { const reason = why.trade(s, pid, i); need(!reason, reason); }
  }
  need(t.give.length + t.get.length + t.giveCash + t.getCash + t.giveImmunity + t.getImmunity > 0, 'A proposta está vazia.');
}
const tradeTerms = (a, from, to) => ({
  from, to, give: [...(a.give || [])], get: [...(a.get || [])], giveCash: a.giveCash || 0, getCash: a.getCash || 0,
  giveImmunity: a.giveImmunity || 0, getImmunity: a.getImmunity || 0,
});
export function tradeProblem(s, terms) {
  try { checkTrade(s, tradeTerms(terms, terms.from, terms.to)); return null; } catch (e) { return e.message; }
}
function executeTrade(s, t) {
  checkTrade(s, t);
  for (const i of t.give) s.props[i].owner = t.to;
  for (const i of t.get) s.props[i].owner = t.from;
  transfer(s, t.from, t.to, t.giveCash, 'Negociação');
  transfer(s, t.to, t.from, t.getCash, 'Negociação');
  // "até" inclui a rodada atual; +n garante n rodadas completas depois desta.
  if (t.giveImmunity) s.deals.push({ owner: t.from, guest: t.to, until: s.round + t.giveImmunity });
  if (t.getImmunity) s.deals.push({ owner: t.to, guest: t.from, until: s.round + t.getImmunity });
  fx(s, 'trade', { from: t.from, to: t.to });
  log(s, t.to, `fechou negócio com ${s.players[t.from].name}.`, 'troca');
}

// ---------- Ações ----------
const inTurn = (s) => need(!s.debts.length && !s.trade && (s.phase === 'roll' || s.phase === 'end'), 'Agora não é possível fazer isso.');
const canRaise = (s) => need(!s.trade && (s.debts.length || ['roll', 'end', 'buy'].includes(s.phase)), 'Agora não é possível fazer isso.');
const inPhase = (s, phase) => need(s.phase === phase && !s.debts.length && !s.trade, 'Ação fora de hora.');
const allow = (reason) => need(!reason, reason);

const ACTIONS = {
  ROLL(s, p) {
    inPhase(s, 'roll');
    s.dice = [die(s), die(s)];
    const [a, b] = s.dice;
    const double = a === b;
    s.rollAgain = false;
    fx(s, 'dice');
    if (p.jail) {
      if (double) {
        p.jail = 0;
        log(s, p.id, `tirou dupla de ${a} e saiu da prisão.`, 'bom');
      } else if (p.jail >= RULES.maxJailTurns) {
        p.jail = 0;
        log(s, p.id, `tirou ${a} e ${b}. Fim da pena: paga a fiança e sai.`);
        startMove(s, a + b);
        return charge(s, p.id, null, RULES.jailFine, 'Fiança');
      } else {
        p.jail++;
        log(s, p.id, `tirou ${a} e ${b} e continua na prisão.`, 'ruim');
        s.phase = 'end';
        return;
      }
      return startMove(s, a + b);
    }
    log(s, p.id, `tirou ${a} e ${b}${double ? ': dupla!' : '.'}`, 'dado');
    if (double && ++s.doubles === 3) {
      log(s, p.id, 'tirou três duplas seguidas: suspeito demais!', 'ruim');
      return goToJail(s);
    }
    s.rollAgain = double;
    startMove(s, a + b);
  },
  LAND(s) { inPhase(s, 'moving'); land(s); },
  PAY_JAIL(s, p) {
    inPhase(s, 'roll');
    need(p.jail, 'Você não está preso.');
    transfer(s, p.id, null, RULES.jailFine, 'Fiança');
    p.jail = 0;
    log(s, p.id, `pagou ${money(RULES.jailFine)} de fiança.`);
  },
  USE_JAIL_CARD(s, p) {
    inPhase(s, 'roll');
    need(p.jail && p.jailCards, 'Você não tem um habeas corpus para usar.');
    p.jailCards--;
    p.jail = 0;
    log(s, p.id, 'usou o habeas corpus e saiu da prisão.', 'bom');
  },
  BUY(s, p) {
    inPhase(s, 'buy');
    const space = BOARD[p.pos];
    transfer(s, p.id, null, space.price, `Compra: ${space.name}`);
    s.props[p.pos].owner = p.id;
    fx(s, 'buy', { player: p.id, prop: p.pos });
    log(s, p.id, `comprou ${space.name} por ${money(space.price)}.`, 'compra');
    finishLanding(s);
  },
  DECLINE(s, p) {
    inPhase(s, 'buy');
    log(s, p.id, `não comprou ${BOARD[p.pos].name}.`);
    if (s.config.auctionOnDecline) startAuction(s, p.pos);
    else finishLanding(s);
  },
  BID(s, p, { amount }) {
    inPhase(s, 'auction');
    const a = s.auction;
    need(isAmount(amount) && amount % RULES.auctionStep === 0, `Lances em múltiplos de ${money(RULES.auctionStep)}.`);
    need(amount >= a.bid + RULES.auctionStep, 'O lance precisa superar o atual.');
    need(amount <= p.cash, 'Saldo insuficiente.');
    Object.assign(a, { bid: amount, bidder: p.id });
    a.history.push({ player: p.id, amount });
    a.index = (a.index + 1) % a.active.length;
    fx(s, 'bid');
    auctionStep(s);
  },
  PASS(s, p) {
    inPhase(s, 'auction');
    const a = s.auction;
    a.active.splice(a.index, 1);
    a.history.push({ player: p.id, amount: null });
    if (a.index >= a.active.length) a.index = 0;
    auctionStep(s);
  },
  ACK_CARD(s) { inPhase(s, 'card'); applyCard(s); },
  INVEST(s, p, { kind, amount }) {
    inPhase(s, 'invest');
    const product = INVESTMENTS[kind];
    need(product && INVEST_AMOUNTS.includes(amount), 'Investimento inválido.');
    transfer(s, p.id, null, amount, `Investimento: ${product.name}`);
    if (kind === 'fixa') {
      p.fixed.push(amount);
      p.invested += amount;
      log(s, p.id, `aplicou ${money(amount)} em renda fixa.`, 'investimento');
    } else {
      const d = die(s);
      const back = Math.round(amount * product.returns[d - 1]);
      transfer(s, null, p.id, back, `Retorno: ${product.name}`);
      fx(s, 'invest', { player: p.id, die: d, amount, back });
      log(s, p.id, `investiu ${money(amount)} em ${product.name.toLowerCase()} (dado ${d}) e recebeu ${money(back)}.`, back >= amount ? 'bom' : 'ruim');
    }
    finishLanding(s);
  },
  SKIP_INVEST(s, p) { inPhase(s, 'invest'); log(s, p.id, 'preferiu não investir.'); finishLanding(s); },
  END_TURN(s) { inPhase(s, 'end'); nextTurn(s); },

  BUILD(s, p, { prop }) {
    inTurn(s);
    allow(why.build(s, p.id, prop));
    transfer(s, p.id, null, buildCost(prop), `Obra: ${BOARD[prop].name}`);
    s.props[prop].level++;
    fx(s, 'build', { prop, player: p.id });
    log(s, p.id, `construiu em ${BOARD[prop].name}: ${levelName(prop, s.props[prop].level).toLowerCase()}.`, 'obra');
  },
  SELL_BUILDING(s, p, { prop }) {
    canRaise(s);
    allow(why.sellBuilding(s, p.id, prop));
    s.props[prop].level--;
    transfer(s, null, p.id, buildingRefund(prop), `Venda de obra: ${BOARD[prop].name}`);
    log(s, p.id, `vendeu uma construção de ${BOARD[prop].name}.`);
  },
  MORTGAGE(s, p, { prop }) {
    canRaise(s);
    allow(why.mortgage(s, p.id, prop));
    s.props[prop].mortgaged = true;
    transfer(s, null, p.id, mortgageValue(prop), `Hipoteca: ${BOARD[prop].name}`);
    log(s, p.id, `hipotecou ${BOARD[prop].name}.`);
  },
  UNMORTGAGE(s, p, { prop }) {
    inTurn(s);
    allow(why.unmortgage(s, p.id, prop));
    transfer(s, p.id, null, unmortgageCost(prop), `Quitação: ${BOARD[prop].name}`);
    s.props[prop].mortgaged = false;
    log(s, p.id, `quitou a hipoteca de ${BOARD[prop].name}.`);
  },
  SELL_PROPERTY(s, p, { prop }) {
    canRaise(s);
    allow(why.sellProperty(s, p.id, prop));
    const value = saleValue(s, prop);
    s.props[prop] = { owner: null, level: 0, mortgaged: false, boost: 0 };
    transfer(s, null, p.id, value, `Venda: ${BOARD[prop].name}`);
    log(s, p.id, `vendeu ${BOARD[prop].name} ao banco por ${money(value)}.`);
  },
  LOAN(s, p, { amount }) {
    canRaise(s);
    need(isAmount(amount) && amount > 0 && amount % RULES.loanStep === 0, 'Valor de empréstimo inválido.');
    need(amount <= loanAvailable(s, p.id), 'Acima do seu limite de crédito.');
    p.loan += amount;
    transfer(s, null, p.id, amount, 'Empréstimo');
    log(s, p.id, `pegou ${money(amount)} emprestado.`, 'banco');
  },
  REPAY(s, p, { amount }) {
    inTurn(s);
    need(isAmount(amount) && amount > 0 && amount <= p.loan, 'Valor de pagamento inválido.');
    need(amount % RULES.loanStep === 0, 'Pague em múltiplos de R$ 1.000.');
    transfer(s, p.id, null, amount, 'Pagamento de empréstimo');
    p.loan -= amount;
    log(s, p.id, `pagou ${money(amount)} do empréstimo.`, 'banco');
  },
  PAY_DEBT(s, p) {
    need(s.debts.length, 'Não há dívida pendente.');
    need(p.cash >= s.debts[0].amount, 'Saldo insuficiente.');
    settle(s, s.debts.shift());
    log(s, p.id, 'quitou a dívida.');
    afterDebt(s);
  },
  BANKRUPT(s) {
    need(s.debts.length, 'Só é possível falir com uma dívida pendente.');
    bankrupt(s, s.debts[0]);
  },

  PROPOSE(s, p, a) {
    inTurn(s);
    need(s.tradesThisTurn < RULES.maxTradesPerTurn, 'Limite de propostas deste turno atingido.');
    const t = tradeTerms(a, p.id, a.to);
    checkTrade(s, t);
    s.tradesThisTurn++;
    s.trade = { ...t, counters: 0 };
    fx(s, 'offer', { from: p.id, to: a.to });
    log(s, p.id, `fez uma proposta a ${s.players[a.to].name}.`, 'troca');
  },
  COUNTER(s, p, a) {
    need(s.trade, 'Não há proposta em aberto.');
    need(s.trade.counters < 4, 'Limite de contrapropostas atingido.');
    const t = tradeTerms(a, p.id, s.trade.from);
    checkTrade(s, t);
    s.trade = { ...t, counters: s.trade.counters + 1 };
    fx(s, 'offer', { from: t.from, to: t.to });
    log(s, p.id, `fez uma contraproposta a ${s.players[t.to].name}.`, 'troca');
  },
  ACCEPT(s) {
    need(s.trade, 'Não há proposta em aberto.');
    const t = s.trade;
    s.trade = null;
    executeTrade(s, t);
  },
  REJECT(s, p) {
    need(s.trade, 'Não há proposta em aberto.');
    fx(s, 'rejected', { from: s.trade.from, to: s.trade.to });
    log(s, p.id, `recusou a proposta de ${s.players[s.trade.from].name}.`, 'troca');
    s.trade = null;
  },
};

export function apply(state, action) {
  need(state.phase !== 'over', 'A partida já terminou.');
  const handler = ACTIONS[action.type];
  need(handler, 'Ação desconhecida.');
  const actor = actorId(state);
  need(action.player === undefined || action.player === actor, 'Não é a sua vez.');
  const s = structuredClone(state);
  s.fx = [];
  s.seq++;
  handler(s, s.players[actor], action);
  for (const p of s.players) if (!p.bankrupt) p.peak = Math.max(p.peak, netWorth(s, p.id));
  return s;
}
