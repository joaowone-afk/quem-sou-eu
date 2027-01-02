// Cálculos financeiros puros e validações de operações sobre propriedades.
import { BOARD, PROPERTY_INDEXES, membersOf, kindOf, maxLevel, buildCost } from './board.js';
import { RULES } from './rules.js';

export const ownedBy = (s, pid) => PROPERTY_INDEXES.filter((i) => s.props[i].owner === pid);
export const ownsGroup = (s, pid, index) => membersOf(index).every((i) => s.props[i].owner === pid);
export const mortgageValue = (i) => BOARD[i].price * RULES.mortgageRate;
export const unmortgageCost = (i) => Math.round(BOARD[i].price * RULES.unmortgageRate);
export const buildingRefund = (i) => buildCost(i) * RULES.sellBuildingRate;
export const saleValue = (s, i) =>
  Math.round(BOARD[i].price * RULES.sellRate) - (s.props[i].mortgaged ? unmortgageCost(i) : 0);

/** Aluguel de uma casa para um nível hipotético (padrão: o nível atual). */
export function rentOf(s, index, diceSum = 7, level = s.props[index].level) {
  const p = s.props[index];
  const space = BOARD[index];
  const kind = kindOf(index);
  let rent;
  if (kind === 'cor') {
    rent = space.rents[level];
    if (level === 0 && p.owner !== null && ownsGroup(s, p.owner, index)) rent *= 2;
  } else {
    const count = p.owner === null ? 1 : ownedBy(s, p.owner).filter((i) => kindOf(i) === kind).length;
    rent = kind === 'transporte' ? RULES.transportRent[count - 1] : diceSum * RULES.companyFactor[count - 1];
    if (level) rent *= 2;
  }
  rent *= 1 + p.boost;
  if (s.market) rent *= s.market.mult;
  return Math.round(rent / 10) * 10;
}

export const hasImmunity = (s, guest, owner) =>
  s.deals.some((d) => d.owner === owner && d.guest === guest && s.round <= d.until);

export function assetsOf(s, pid) {
  const p = s.players[pid];
  let properties = 0;
  let buildings = 0;
  for (const i of ownedBy(s, pid)) {
    properties += s.props[i].mortgaged ? BOARD[i].price - unmortgageCost(i) : BOARD[i].price;
    buildings += s.props[i].level * buildCost(i);
  }
  const total = p.cash + properties + buildings + p.invested - p.loan;
  return { cash: p.cash, properties, buildings, invested: p.invested, loan: p.loan, total };
}
export const netWorth = (s, pid) => assetsOf(s, pid).total;

export function loanLimit(s, pid) {
  const { properties, buildings } = assetsOf(s, pid);
  const raw = Math.floor(((properties + buildings) * 0.5) / RULES.loanStep) * RULES.loanStep;
  return Math.min(RULES.loanMax, Math.max(RULES.loanMin, raw));
}
export const loanAvailable = (s, pid) => Math.max(0, loanLimit(s, pid) - s.players[pid].loan);

/** Quanto o jogador consegue juntar vendendo tudo (sem contar empréstimo). */
export const liquidationValue = (s, pid) =>
  ownedBy(s, pid).reduce((sum, i) => sum + saleValue(s, i) + s.props[i].level * buildingRefund(i), s.players[pid].cash);

// ---- Validações: devolvem o motivo do bloqueio ou null quando é permitido ----
const mine = (s, pid, i) => (s.props[i]?.owner === pid ? null : 'Esta propriedade não é sua.');
const groupHasBuildings = (s, i) => membersOf(i).some((m) => s.props[m].level > 0);

export const why = {
  build(s, pid, i) {
    const p = s.props[i];
    if (mine(s, pid, i)) return mine(s, pid, i);
    if (!ownsGroup(s, pid, i)) return 'Complete a categoria para construir.';
    if (membersOf(i).some((m) => s.props[m].mortgaged)) return 'Há hipoteca nesta categoria.';
    if (p.level >= maxLevel(i)) return 'Já está no nível máximo.';
    if (p.level > Math.min(...membersOf(i).map((m) => s.props[m].level))) return 'Construa por igual na categoria.';
    if (s.players[pid].cash < buildCost(i)) return 'Saldo insuficiente.';
    return null;
  },
  sellBuilding(s, pid, i) {
    const p = s.props[i];
    if (mine(s, pid, i)) return mine(s, pid, i);
    if (p.level === 0) return 'Não há construções aqui.';
    if (p.level < Math.max(...membersOf(i).map((m) => s.props[m].level))) return 'Venda por igual na categoria.';
    return null;
  },
  mortgage(s, pid, i) {
    if (mine(s, pid, i)) return mine(s, pid, i);
    if (s.props[i].mortgaged) return 'Já está hipotecada.';
    if (groupHasBuildings(s, i)) return 'Venda antes as construções da categoria.';
    return null;
  },
  unmortgage(s, pid, i) {
    if (mine(s, pid, i)) return mine(s, pid, i);
    if (!s.props[i].mortgaged) return 'Não está hipotecada.';
    if (s.players[pid].cash < unmortgageCost(i)) return 'Saldo insuficiente.';
    return null;
  },
  sellProperty(s, pid, i) {
    if (mine(s, pid, i)) return mine(s, pid, i);
    if (groupHasBuildings(s, i)) return 'Venda antes as construções da categoria.';
    return null;
  },
  trade(s, pid, i) {
    if (s.props[i]?.owner !== pid) return 'A propriedade não pertence a esse jogador.';
    if (groupHasBuildings(s, i)) return 'Categorias com construções não podem ser negociadas.';
    return null;
  },
};

export function ranking(s) {
  return s.players
    .map((p) => ({ id: p.id, bankrupt: p.bankrupt, order: p.bankruptOrder, props: p.bankrupt ? p.propsAtEnd : ownedBy(s, p.id).length, ...assetsOf(s, p.id), peak: p.peak }))
    .sort((a, b) => a.bankrupt - b.bankrupt || (a.bankrupt ? b.order - a.order : b.total - a.total || b.cash - a.cash));
}
