// Inteligência artificial: dado o estado, devolve a próxima ação do jogador da vez.
import { BOARD, GROUPS, PROPERTY_INDEXES, membersOf, groupMembers, buildCost } from './board.js';
import { RULES } from './rules.js';
import { actorId, tradeProblem } from './engine.js';
import {
  why, ownedBy, rentOf, unmortgageCost, mortgageValue, loanAvailable, saleValue, netWorth, buildingRefund,
} from './finance.js';

const PROFILE = {
  facil: { reserve: 3500, auction: 0.75, build: 0.5, trade: 0, greed: 1.0, blocks: false },
  normal: { reserve: 2000, auction: 1.0, build: 0.9, trade: 0.5, greed: 1.08, blocks: false },
  dificil: { reserve: 1400, auction: 1.15, build: 1, trade: 0.9, greed: 1.12, blocks: true },
};
const profileOf = (s, pid) => PROFILE[s.players[pid].ai] || PROFILE.normal;

/** Reserva de caixa: cresce com o perigo do tabuleiro. */
function reserveFor(s, pid) {
  const rents = PROPERTY_INDEXES.filter((i) => s.props[i].owner !== null && s.props[i].owner !== pid && !s.props[i].mortgaged)
    .map((i) => rentOf(s, i));
  const danger = rents.length ? Math.max(...rents) * 0.35 : 0;
  return Math.max(profileOf(s, pid).reserve, Math.min(danger, 5000));
}

/** Valor estratégico de uma carteira: categorias completas valem muito mais. */
function portfolio(s, pid, owner = (i) => s.props[i].owner) {
  let total = 0;
  for (const g of Object.keys(GROUPS)) {
    const members = groupMembers(g);
    const mine = members.filter((i) => owner(i) === pid);
    if (!mine.length) continue;
    const factor = mine.length === members.length ? (GROUPS[g].kind === 'cor' ? 2.2 : 1.5) : mine.length === members.length - 1 ? 1.25 : 1;
    for (const i of mine) total += BOARD[i].price * (factor + s.props[i].boost * 0.3) - (s.props[i].mortgaged ? unmortgageCost(i) : 0);
  }
  return total;
}
function valueFor(s, pid, prop) {
  const withIt = portfolio(s, pid, (i) => (i === prop ? pid : s.props[i].owner));
  return withIt - portfolio(s, pid);
}

const immunityValue = (s, owner, rounds) =>
  (ownedBy(s, owner).filter((i) => !s.props[i].mortgaged).reduce((n, i) => n + rentOf(s, i), 0) / 40) * rounds;

/** Ganho líquido da proposta para `pid` (positivo = vantajosa). */
export function tradeGain(s, t, pid) {
  const other = pid === t.from ? t.to : t.from;
  const after = (i) => (t.give.includes(i) ? t.to : t.get.includes(i) ? t.from : s.props[i].owner);
  const sign = pid === t.from ? 1 : -1;
  const mine = portfolio(s, pid, after) - portfolio(s, pid);
  const theirs = portfolio(s, other, after) - portfolio(s, other);
  const cash = sign * (t.getCash - t.giveCash);
  const immunity = sign * (immunityValue(s, t.to, t.getImmunity) - immunityValue(s, t.from, t.giveImmunity));
  // Fortalecer demais o adversário tem custo.
  const helps = Math.max(0, theirs) * (profileOf(s, pid).blocks ? 0.4 : 0.2);
  return mine + cash + immunity - helps;
}
function acceptsTrade(s, t) {
  const me = t.to;
  if (s.players[me].cash - t.getCash + t.giveCash < 500 && t.getCash > 0) return false;
  const given = t.get.reduce((n, i) => n + BOARD[i].price, 0) + t.getCash;
  return tradeGain(s, t, me) > given * (profileOf(s, me).greed - 1);
}

const round100 = (n) => Math.ceil(n / 100) * 100;

/** Procura uma troca que complete uma categoria e seja boa para os dois lados. */
function findTrade(s, pid) {
  const me = s.players[pid];
  let best = null;
  for (const g of Object.keys(GROUPS)) {
    if (GROUPS[g].kind !== 'cor') continue;
    const missing = groupMembers(g).filter((i) => s.props[i].owner !== pid);
    if (missing.length !== 1 || s.props[missing[0]].owner === null) continue;
    const want = missing[0];
    const to = s.props[want].owner;
    if (why.trade(s, to, want)) continue;
    const spare = ownedBy(s, pid).filter((i) => BOARD[i].group !== g && !why.trade(s, pid, i)
      && membersOf(i).some((m) => s.props[m].owner !== pid));
    for (const give of [[], ...spare.map((i) => [i])]) {
      const t = { from: pid, to, give, get: [want], giveCash: 0, getCash: 0, giveImmunity: 0, getImmunity: 0 };
      const deficit = BOARD[want].price * 0.15 - tradeGain(s, t, to);
      if (deficit > 0) t.giveCash = round100(deficit);
      const gain = tradeGain(s, t, pid);
      if (gain <= 0 || me.cash - t.giveCash < 1200 || tradeProblem(s, t)) continue;
      if (!best || gain > best.gain) best = { gain, t };
    }
  }
  return best?.t || null;
}

function manage(s, pid, rnd) {
  const me = s.players[pid];
  const profile = profileOf(s, pid);
  const reserve = reserveFor(s, pid);
  const spendable = me.cash - reserve;

  // Construir onde o aluguel cresce mais por real investido.
  const sites = ownedBy(s, pid)
    .filter((i) => !why.build(s, pid, i) && buildCost(i) <= spendable)
    .map((i) => ({ i, score: (rentOf(s, i, 7, s.props[i].level + 1) - rentOf(s, i)) / buildCost(i) }))
    .sort((a, b) => b.score - a.score);
  if (sites.length && rnd() < profile.build) return { type: 'BUILD', prop: sites[0].i };

  const pledged = ownedBy(s, pid).filter((i) => s.props[i].mortgaged && unmortgageCost(i) <= spendable);
  if (pledged.length) return { type: 'UNMORTGAGE', prop: pledged[0] };
  if (me.loan && spendable >= RULES.loanStep) {
    const amount = Math.min(me.loan, Math.floor(spendable / RULES.loanStep) * RULES.loanStep);
    return { type: 'REPAY', amount };
  }
  if (s.phase === 'roll' && s.tradesThisTurn === 0 && s.doubles === 0 && rnd() < profile.trade * 0.5) {
    const t = findTrade(s, pid);
    if (t) return { type: 'PROPOSE', ...t };
  }
  return null;
}

/** Levanta dinheiro com a menor perda possível. */
function raiseCash(s, pid, amount) {
  const mine = ownedBy(s, pid);
  const inFullGroup = (i) => membersOf(i).every((m) => s.props[m].owner === pid);
  const mortgageable = mine.filter((i) => !why.mortgage(s, pid, i))
    .sort((a, b) => inFullGroup(a) - inFullGroup(b) || mortgageValue(a) - mortgageValue(b));
  if (mortgageable.length && !inFullGroup(mortgageable[0])) return { type: 'MORTGAGE', prop: mortgageable[0] };
  const gap = amount - s.players[pid].cash;
  const credit = loanAvailable(s, pid);
  const ask = Math.ceil(gap / RULES.loanStep) * RULES.loanStep;
  if (credit >= ask && netWorth(s, pid) > amount) return { type: 'LOAN', amount: ask };
  if (mortgageable.length) return { type: 'MORTGAGE', prop: mortgageable[0] };
  const buildings = mine.filter((i) => !why.sellBuilding(s, pid, i)).sort((a, b) => buildingRefund(a) - buildingRefund(b));
  if (buildings.length) return { type: 'SELL_BUILDING', prop: buildings[0] };
  const sellable = mine.filter((i) => !why.sellProperty(s, pid, i) && saleValue(s, i) > 0);
  if (sellable.length) return { type: 'SELL_PROPERTY', prop: sellable[0] };
  if (credit > 0) return { type: 'LOAN', amount: credit };
  return { type: 'BANKRUPT' };
}

function jailMove(s, me) {
  const free = PROPERTY_INDEXES.filter((i) => s.props[i].owner === null).length;
  const wantsOut = free > 6; // no fim do jogo a cela é um abrigo contra aluguéis
  if (wantsOut && me.jailCards) return { type: 'USE_JAIL_CARD' };
  if (wantsOut && me.cash > 3000) return { type: 'PAY_JAIL' };
  return { type: 'ROLL' };
}

export function decide(s, rnd = Math.random) {
  const pid = actorId(s);
  const me = s.players[pid];
  const profile = profileOf(s, pid);

  if (s.trade) return { type: acceptsTrade(s, s.trade) ? 'ACCEPT' : 'REJECT' };
  if (s.debts.length) {
    const { amount } = s.debts[0];
    return me.cash >= amount ? { type: 'PAY_DEBT' } : raiseCash(s, pid, amount);
  }
  switch (s.phase) {
    case 'moving': return { type: 'LAND' };
    case 'card': return { type: 'ACK_CARD' };
    case 'roll': return manage(s, pid, rnd) || (me.jail ? jailMove(s, me) : { type: 'ROLL' });
    case 'end': return manage(s, pid, rnd) || { type: 'END_TURN' };
    case 'buy': {
      const { price } = BOARD[me.pos];
      const value = valueFor(s, pid, me.pos);
      const key = value > price * 1.4;
      if (me.cash < price) {
        const ask = Math.ceil((price - me.cash + 500) / RULES.loanStep) * RULES.loanStep;
        return key && me.ai !== 'facil' && ask <= loanAvailable(s, pid) ? { type: 'LOAN', amount: ask } : { type: 'DECLINE' };
      }
      const floor = key ? 300 : profile.reserve * 0.5;
      return { type: me.cash - price >= floor ? 'BUY' : 'DECLINE' };
    }
    case 'auction': {
      const a = s.auction;
      let limit = valueFor(s, pid, a.prop) * profile.auction * 0.9;
      if (profile.blocks) { // dificulta que um rival complete a categoria
        const rival = s.players.some((p) => p.id !== pid && !p.bankrupt && valueFor(s, p.id, a.prop) > BOARD[a.prop].price * 1.6);
        if (rival) limit = Math.max(limit, BOARD[a.prop].price * 1.3);
      }
      limit = Math.min(limit, me.cash - 500);
      const raise = a.bid < limit * 0.6 ? 300 : 100;
      const bid = Math.max(a.bid + raise, a.bid ? 0 : round100(BOARD[a.prop].price * 0.3));
      return bid <= limit ? { type: 'BID', amount: bid } : { type: 'PASS' };
    }
    case 'invest': {
      const extra = me.cash - reserveFor(s, pid);
      if (extra < 1000) return { type: 'SKIP_INVEST' };
      const amount = [5000, 3000, 2000, 1000].find((n) => n <= extra * 0.5) || 1000;
      const kind = me.ai === 'dificil' && extra > 6000 ? 'acoes' : rnd() < 0.15 ? 'startup' : rnd() < 0.5 ? 'acoes' : 'fixa';
      return { type: 'INVEST', kind, amount: kind === 'startup' ? 1000 : amount };
    }
    default: return null;
  }
}
