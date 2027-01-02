import { ROUTE_POINTS, ROUTES } from './map';
import { TICKETS } from './tickets';
import { cheapestPath, isConnected, routesOf } from './graph';
import { canPass, handSize, minKeep, paymentOptions, routeBlockReason, type Payment } from './engine';
import { TRAIN_COLORS, type Action, type GameState, type Route, type TrainColor } from './types';

/*
 * O bot só usa informação que um humano teria: a própria mão e os próprios
 * objetivos, o tabuleiro, a mesa aberta e os vagões de cada um.
 */

interface Plan {
  /** rotas que ainda precisam ser conquistadas → importância */
  needed: Map<number, number>;
  openTickets: number;
}

/** Custo de uma rota para o planejamento: 0 se já é minha, Infinity se não posso usar. */
function planCost(s: GameState, me: number, planned: Set<number>) {
  const hand = s.players[me].hand;
  // rotas cujas cartas já estão na mão ficam um pouco mais atraentes
  const missing = (r: Route) => {
    const have = r.color === 'gray' ? Math.max(...TRAIN_COLORS.map((c) => hand[c])) : hand[r.color];
    return Math.max(0, r.length - have);
  };
  return (r: Route) => {
    if (s.claimed[r.id] === me) return 0;
    if (r.twin !== null && s.claimed[r.twin] === me) return Infinity;
    if (routeBlockReason(s, { ...r, length: 0 }, me)) return Infinity;
    return planned.has(r.id) ? r.length * 0.2 : r.length + 0.4 + missing(r) * 0.25;
  };
}

function makePlan(s: GameState, me: number, tickets: number[]): Plan {
  const mine = routesOf(s, me);
  const planned = new Set<number>();
  const needed = new Map<number, number>();
  let wagons = s.players[me].wagons;
  let openTickets = 0;
  const open = tickets
    .filter((id) => !isConnected(mine, TICKETS[id].a, TICKETS[id].b))
    .sort((a, b) => TICKETS[b].points - TICKETS[a].points);
  for (const id of open) {
    const t = TICKETS[id];
    const path = cheapestPath(t.a, t.b, planCost(s, me, planned));
    if (!path) continue;
    const fresh = path.routes.filter((r) => s.claimed[r] !== me && !planned.has(r));
    const cost = fresh.reduce((n, r) => n + ROUTES[r].length, 0);
    if (cost > wagons) continue; // não cabe nos vagões que restam
    wagons -= cost;
    openTickets++;
    for (const r of path.routes) {
      if (s.claimed[r] === me) continue;
      planned.add(r);
      needed.set(r, (needed.get(r) ?? 0) + t.points);
    }
  }
  return { needed, openTickets };
}

/** Quanto o desvio ficaria mais caro se esta rota fosse tomada por outro. */
function detourPenalty(s: GameState, me: number, route: Route): number {
  if (route.twin !== null && s.claimed[route.twin] === undefined && s.players.length > 3) return 0;
  const without = cheapestPath(route.a, route.b, (r) =>
    r.id === route.id || r.id === route.twin ? Infinity : planCost(s, me, new Set())(r));
  return without ? Math.max(0, without.cost - route.length) : 20;
}

/** Rota que fecha um corredor de um adversário (ligaria duas pontas da rede dele). */
function blockingTarget(s: GameState, me: number): { route: Route; pay: Payment } | null {
  let best: { route: Route; pay: Payment; score: number } | null = null;
  for (let opp = 0; opp < s.players.length; opp++) {
    if (opp === me) continue;
    const theirs = routesOf(s, opp);
    if (theirs.length < 3) continue;
    const ends = new Set(theirs.flatMap((r) => [r.a, r.b]));
    for (const r of ROUTES) {
      if (r.length > 3 || !ends.has(r.a) || !ends.has(r.b) || isConnected(theirs, r.a, r.b)) continue;
      if (routeBlockReason(s, r, me)) continue;
      const pay = paymentOptions(s.players[me].hand, r)[0];
      if (!pay || pay.locos > 0) continue;
      const score = detourPenalty(s, opp, r);
      if (score >= 4 && (!best || score > best.score)) best = { route: r, pay, score };
    }
  }
  return best;
}

const claim = (route: Route, pay: Payment): Action => ({ type: 'claim', routeId: route.id, color: pay.color, locos: pay.locos });

/** Entre as formas de pagar, evita gastar locomotivas e cores que o plano precisa. */
function bestPayment(s: GameState, me: number, route: Route, plan: Plan): Payment | undefined {
  const reserve = new Map<string, number>();
  for (const id of plan.needed.keys()) {
    const r = ROUTES[id];
    if (r.id !== route.id && r.color !== 'gray') reserve.set(r.color, (reserve.get(r.color) ?? 0) + r.length);
  }
  const hand = s.players[me].hand;
  const cost = (p: Payment) => {
    const color = p.color === 'loco' ? 0 : Math.min(reserve.get(p.color) ?? 0, p.colorCards);
    const leftover = p.color === 'loco' ? 0 : hand[p.color] - p.colorCards;
    return p.locos * 3 + color * (route.color === 'gray' ? 2 : 0) - (leftover === 0 ? 0.5 : 0);
  };
  return paymentOptions(hand, route).sort((a, b) => cost(a) - cost(b))[0];
}

function chooseDraw(s: GameState, me: number, plan: Plan): Action {
  const hand = s.players[me].hand;
  const second = s.phase === 'drawing';
  const want = new Map<TrainColor, number>();
  const addWant = (color: TrainColor, weight: number) => want.set(color, (want.get(color) ?? 0) + weight);
  const targets = plan.needed.size
    ? [...plan.needed].map(([id, w]) => ({ r: ROUTES[id], w }))
    : ROUTES.filter((r) => r.length >= 4 && !routeBlockReason(s, r, me)).map((r) => ({ r, w: ROUTE_POINTS[r.length] }));
  for (const { r, w } of targets) {
    if (r.color !== 'gray') {
      const deficit = r.length - hand[r.color] - hand.loco;
      if (deficit > 0) addWant(r.color, w / deficit + w * 0.2);
    } else {
      const color = [...TRAIN_COLORS].sort((a, b) => hand[b] - hand[a])[0];
      if (hand[color] + hand.loco < r.length) addWant(color, w * 0.3);
    }
  }

  let bestIndex = -1;
  let bestScore = 0;
  s.market.forEach((card, i) => {
    if (card === 'loco') return;
    const score = (want.get(card) ?? 0) + hand[card] * 0.1;
    if ((want.get(card) ?? 0) > 0 && score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  });

  const locoIndex = second ? -1 : s.market.indexOf('loco');
  // a locomotiva aberta vale o turno quando completa uma rota do plano
  if (locoIndex >= 0) {
    const completes = [...plan.needed.keys()].some((id) => {
      const r = ROUTES[id];
      return !paymentOptions(hand, r).length && paymentOptions({ ...hand, loco: hand.loco + 1 }, r).length > 0 && r.length >= 4;
    });
    if (completes || bestIndex < 0) return { type: 'drawMarket', index: locoIndex };
  }
  if (bestIndex >= 0) return { type: 'drawMarket', index: bestIndex };
  if (s.deck.length || s.discard.length) return { type: 'drawDeck' };
  const any = s.market.findIndex((c) => !second || c !== 'loco');
  return { type: 'drawMarket', index: Math.max(0, any) };
}

function chooseTickets(s: GameState, me: number): Action {
  const p = s.players[me];
  const scored = s.offer.map((id) => {
    const t = TICKETS[id];
    const plan = makePlan(s, me, [...p.tickets]);
    const path = cheapestPath(t.a, t.b, planCost(s, me, new Set(plan.needed.keys())));
    const cost = path ? path.routes.filter((r) => s.claimed[r] !== me && !plan.needed.has(r))
      .reduce((n, r) => n + ROUTES[r].length, 0) : 999;
    const planned = [...plan.needed.keys()].reduce((n, r) => n + ROUTES[r].length, 0);
    const feasible = cost + planned <= p.wagons - 2;
    return { id, cost, feasible, value: feasible ? t.points - cost * 0.6 : -t.points };
  });
  scored.sort((a, b) => b.value - a.value);
  const keep = scored.slice(0, minKeep(s)).map((x) => x.id);
  let budget = p.wagons * 0.75;
  for (const x of scored) {
    if (keep.includes(x.id)) {
      budget -= x.cost;
    } else if (x.feasible && x.cost <= budget && (s.phase === 'setup' ? x.cost <= 7 : x.cost <= 4)) {
      keep.push(x.id);
      budget -= x.cost;
    }
  }
  return { type: 'keepTickets', keep };
}

export function botAction(s: GameState): Action {
  const me = s.current;
  const p = s.players[me];
  if (s.phase === 'setup' || s.phase === 'tickets') return chooseTickets(s, me);
  const plan = makePlan(s, me, p.tickets);
  if (s.phase === 'drawing') return chooseDraw(s, me, plan);
  if (canPass(s)) return { type: 'pass' };

  const endgame = s.finalTurns !== null || p.wagons <= 8 || s.players.some((x) => x.wagons <= 6);
  const rivalWagons = Math.min(...s.players.filter((_, i) => i !== me).map((x) => x.wagons));
  const affordable = ROUTES.filter((r) => !routeBlockReason(s, r, me))
    .map((r) => ({ route: r, pay: bestPayment(s, me, r, plan) }))
    .filter((x): x is { route: Route; pay: Payment } => !!x.pay);

  // 1. rotas do plano: primeiro as mais importantes e difíceis de contornar
  const planned = affordable
    .filter((x) => plan.needed.has(x.route.id))
    .map((x) => ({
      ...x,
      score: plan.needed.get(x.route.id)! + detourPenalty(s, me, x.route) * 3 + ROUTE_POINTS[x.route.length] - x.pay.locos * 2,
    }))
    .sort((a, b) => b.score - a.score);
  if (planned.length) return claim(planned[0].route, planned[0].pay);

  // 2. bloquear um adversário quando custa pouco e não compromete o plano
  const plannedWagons = [...plan.needed.keys()].reduce((n, id) => n + ROUTES[id].length, 0);
  const block = blockingTarget(s, me);
  if (block && p.wagons - block.route.length >= plannedWagons + 10) return claim(block.route, block.pay);

  // 3. sem pendências (ou mão cheia / fim de jogo): buscar pontos
  const spare = p.wagons - plannedWagons;
  const byPoints = affordable
    .filter((x) => endgame || !plan.needed.size || x.route.length <= spare)
    .sort((a, b) =>
      ROUTE_POINTS[b.route.length] / b.route.length - ROUTE_POINTS[a.route.length] / a.route.length ||
      a.pay.locos - b.pay.locos);
  if (byPoints.length) {
    const top = byPoints[0];
    const free = !plan.needed.size;
    if (endgame || (free && top.route.length >= 3)) return claim(top.route, top.pay);
    // mão cheia: gasta só cartas que o plano não usa e mantém folga de vagões
    const reserved = new Set([...plan.needed.keys()].map((id) => ROUTES[id].color));
    const surplus = byPoints.find((x) =>
      x.route.length >= 3 && x.route.length + 8 <= spare && !x.pay.locos && !reserved.has(x.pay.color as TrainColor));
    if (surplus && handSize(p.hand) >= 16) return claim(surplus.route, surplus.pay);
  }

  // 4. todos os objetivos resolvidos e sobra de vagões: buscar novos
  if (!plan.openTickets && s.ticketDeck.length && p.wagons >= 20 && rivalWagons >= 14 && s.finalTurns === null && handSize(p.hand) >= 6) {
    return { type: 'drawTickets' };
  }

  if (s.deck.length || s.discard.length || s.market.length) return chooseDraw(s, me, plan);
  if (affordable.length) return claim(affordable[0].route, affordable[0].pay);
  return { type: 'drawTickets' };
}
