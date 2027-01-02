import { ROUTE_POINTS, ROUTES, cityName, routeName } from './map';
import { TICKETS } from './tickets';
import { isConnected, longestPath, routesOf } from './graph';
import {
  ALL_CARDS, TRAIN_COLORS,
  type Action, type Card, type GameState, type Hand, type Player, type PlayerConfig, type PlayerResult,
  type Route, type TrainColor,
} from './types';

export const WAGONS = 45;
export const MARKET_SIZE = 5;
export const COLOR_CARDS = 12;
export const LOCO_CARDS = 14;
export const START_CARDS = 4;
export const LAST_ROUND_AT = 2;
export const LONGEST_BONUS = 10;

export const CARD_NAMES: Record<Card, string> = {
  red: 'Vermelho', blue: 'Azul', green: 'Verde', yellow: 'Amarelo', black: 'Preto',
  white: 'Branco', orange: 'Laranja', pink: 'Rosa', loco: 'Locomotiva',
};

// ---------- aleatoriedade com semente (partidas reproduzíveis e salváveis) ----------
function random(s: GameState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(s: GameState, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const emptyHand = (): Hand => Object.fromEntries(ALL_CARDS.map((c) => [c, 0])) as Hand;
export const handSize = (h: Hand) => ALL_CARDS.reduce((n, c) => n + h[c], 0);

function log(s: GameState, player: number | null, text: string) {
  s.log.push({ n: ++s.logSeq, player, text });
  if (s.log.length > 80) s.log.shift();
}

// ---------- baralho ----------
function takeFromDeck(s: GameState): Card | null {
  if (!s.deck.length) {
    if (!s.discard.length) return null;
    s.deck = shuffle(s, s.discard);
    s.discard = [];
    log(s, null, 'O descarte foi embaralhado e virou o novo baralho.');
  }
  return s.deck.pop()!;
}

/** Completa a mesa e aplica a regra das 3 locomotivas abertas. */
function refillMarket(s: GameState) {
  for (let guard = 0; guard < 20; guard++) {
    while (s.market.length < MARKET_SIZE) {
      const card = takeFromDeck(s);
      if (!card) break;
      s.market.push(card);
    }
    if (s.market.filter((c) => c === 'loco').length < 3) return;
    // só vale trocar se existirem cartas comuns suficientes para uma mesa válida
    const normals = [...s.market, ...s.deck, ...s.discard].filter((c) => c !== 'loco').length;
    if (normals < 3) return;
    s.discard.push(...s.market);
    s.market = [];
    log(s, null, 'Três locomotivas na mesa: as cinco cartas foram trocadas.');
  }
}

const canDrawAny = (s: GameState) => s.deck.length > 0 || s.discard.length > 0 || s.market.length > 0;
const canDrawSecond = (s: GameState) =>
  s.deck.length > 0 || s.discard.length > 0 || s.market.some((c) => c !== 'loco');

// ---------- rotas ----------
/** Motivo pelo qual o jogador não pode ocupar a rota (null = disponível). Não considera cartas. */
export function routeBlockReason(s: GameState, route: Route, player: number): string | null {
  const owner = s.claimed[route.id];
  if (owner !== undefined) return `Rota ocupada por ${s.players[owner].name}.`;
  if (route.twin !== null) {
    const twinOwner = s.claimed[route.twin];
    if (twinOwner === player) return 'Você já ocupa a outra via desta rota dupla.';
    if (twinOwner !== undefined && s.players.length <= 3) {
      return 'Com 2 ou 3 jogadores, só uma via da rota dupla pode ser usada.';
    }
  }
  if (s.players[player].wagons < route.length) return `Vagões insuficientes (precisa de ${route.length}).`;
  return null;
}

export interface Payment { color: TrainColor | 'loco'; colorCards: number; locos: number }

/** Todas as formas de pagar a rota com a mão atual, usando menos locomotivas primeiro. */
export function paymentOptions(hand: Hand, route: Route): Payment[] {
  const colors = route.color === 'gray' ? TRAIN_COLORS : [route.color];
  const out: Payment[] = [];
  for (const color of colors) {
    for (let locos = 0; locos < route.length; locos++) {
      const need = route.length - locos;
      if (hand[color] >= need && hand.loco >= locos) out.push({ color, colorCards: need, locos });
    }
  }
  if (hand.loco >= route.length) out.push({ color: 'loco', colorCards: 0, locos: route.length });
  return out.sort((a, b) => a.locos - b.locos);
}

export function claimableRoutes(s: GameState, player: number): Route[] {
  const hand = s.players[player].hand;
  return ROUTES.filter((r) => !routeBlockReason(s, r, player) && paymentOptions(hand, r).length > 0);
}

export function ticketDone(s: GameState, player: number, ticketId: number): boolean {
  const t = TICKETS[ticketId];
  return isConnected(routesOf(s, player), t.a, t.b);
}

export const canPass = (s: GameState) =>
  s.phase === 'turn' && !canDrawAny(s) && !s.ticketDeck.length && !claimableRoutes(s, s.current).length;

export const minKeep = (s: GameState) => Math.min(s.phase === 'setup' ? 2 : 1, s.offer.length);

// ---------- criação ----------
export function createGame(configs: PlayerConfig[], seed = Math.floor(Math.random() * 2 ** 31)): GameState {
  if (configs.length < 2 || configs.length > 5) throw new Error('A partida precisa de 2 a 5 jogadores.');
  if (new Set(configs.map((c) => c.color)).size !== configs.length) throw new Error('Cada jogador precisa de uma cor própria.');
  const s: GameState = {
    version: 0, rng: seed | 0, players: [], current: 0, phase: 'setup', deck: [], discard: [], market: [],
    ticketDeck: [], offer: [], claimed: {}, finalTurns: null, lastRoundBy: null, passStreak: 0, turnNumber: 1,
    log: [], logSeq: 0,
  };
  for (const color of TRAIN_COLORS) for (let i = 0; i < COLOR_CARDS; i++) s.deck.push(color);
  for (let i = 0; i < LOCO_CARDS; i++) s.deck.push('loco');
  shuffle(s, s.deck);
  s.ticketDeck = shuffle(s, TICKETS.map((t) => t.id));
  s.players = configs.map((c): Player => {
    const hand = emptyHand();
    for (let i = 0; i < START_CARDS; i++) hand[s.deck.pop()!]++;
    return {
      ...c, hand, tickets: [], wagons: WAGONS, routePoints: 0,
      stats: { cardsFromDeck: 0, cardsFromMarket: 0, locosDrawn: 0, ticketDraws: 0, turns: 0 },
    };
  });
  refillMarket(s);
  s.offer = s.ticketDeck.splice(0, 3);
  log(s, null, 'A partida começou. Cada jogador escolhe seus objetivos.');
  return s;
}

// ---------- turnos ----------
function endTurn(s: GameState) {
  const p = s.players[s.current];
  p.stats.turns++;
  s.offer = [];

  if (s.finalTurns !== null) {
    s.finalTurns--;
    if (s.finalTurns <= 0) return finish(s, 'A última rodada terminou.');
  } else if (p.wagons <= LAST_ROUND_AT) {
    s.finalTurns = s.players.length; // todos, inclusive quem ativou, jogam mais uma vez
    s.lastRoundBy = s.current;
    log(s, s.current, `ÚLTIMA RODADA! ${p.name} ficou com ${p.wagons} vagões.`);
  }
  if (s.passStreak >= s.players.length) return finish(s, 'Ninguém tinha mais jogadas possíveis.');

  s.current = (s.current + 1) % s.players.length;
  s.phase = 'turn';
  s.turnNumber++;
}

function finish(s: GameState, why: string) {
  s.phase = 'over';
  s.offer = [];
  log(s, null, `Fim de partida. ${why}`);
}

const objectives = (n: number) => `${n} ${n === 1 ? 'objetivo' : 'objetivos'}`;

class Invalid extends Error {}
const fail = (msg: string): never => {
  throw new Invalid(msg);
};

function run(s: GameState, action: Action) {
  const p = s.players[s.current];
  switch (action.type) {
    case 'keepTickets': {
      if (s.phase !== 'setup' && s.phase !== 'tickets') fail('Não há objetivos para escolher agora.');
      const keep = [...new Set(action.keep)];
      if (keep.some((id) => !s.offer.includes(id))) fail('Objetivo fora das opções oferecidas.');
      if (keep.length < minKeep(s)) fail(`Fique com pelo menos ${objectives(minKeep(s))}.`);
      p.tickets.push(...keep);
      s.ticketDeck.push(...s.offer.filter((id) => !keep.includes(id)));
      log(s, s.current, `${p.name} ficou com ${objectives(keep.length)}.`);
      if (s.phase === 'setup') {
        s.offer = [];
        if (s.current === s.players.length - 1) {
          s.current = 0;
          s.phase = 'turn';
          log(s, null, 'Objetivos escolhidos. Boa viagem!');
        } else {
          s.current++;
          s.offer = s.ticketDeck.splice(0, 3);
        }
      } else {
        s.passStreak = 0;
        endTurn(s);
      }
      return;
    }
    case 'drawDeck':
    case 'drawMarket': {
      if (s.phase !== 'turn' && s.phase !== 'drawing') fail('Não é possível comprar cartas agora.');
      const second = s.phase === 'drawing';
      let card: Card;
      let fromMarket = false;
      if (action.type === 'drawDeck') {
        card = takeFromDeck(s) ?? fail('O baralho e o descarte estão vazios.');
        p.stats.cardsFromDeck++;
        log(s, s.current, `${p.name} comprou uma carta do baralho.`);
      } else {
        card = s.market[action.index] ?? fail('Não há carta nessa posição.');
        if (second && card === 'loco') fail('A locomotiva aberta só pode ser a única compra do turno.');
        fromMarket = true;
        const next = takeFromDeck(s);
        if (next) s.market[action.index] = next;
        else s.market.splice(action.index, 1);
        p.stats.cardsFromMarket++;
        log(s, s.current, `${p.name} pegou ${CARD_NAMES[card]} da mesa.`);
      }
      p.hand[card]++;
      if (card === 'loco') p.stats.locosDrawn++;
      if (fromMarket) refillMarket(s);
      s.passStreak = 0;
      if (second || (fromMarket && card === 'loco') || !canDrawSecond(s)) endTurn(s);
      else s.phase = 'drawing';
      return;
    }
    case 'claim': {
      if (s.phase !== 'turn') fail('Você só pode conquistar uma rota como única ação do turno.');
      const route = ROUTES[action.routeId] ?? fail('Rota inexistente.');
      const blocked = routeBlockReason(s, route, s.current);
      if (blocked) fail(blocked);
      const option = paymentOptions(p.hand, route).find((o) => o.color === action.color && o.locos === action.locos);
      if (!option) fail('Cartas insuficientes ou combinação inválida para esta rota.');
      const { color, colorCards, locos } = option!;
      if (color !== 'loco') {
        p.hand[color] -= colorCards;
        for (let i = 0; i < colorCards; i++) s.discard.push(color);
      }
      p.hand.loco -= locos;
      for (let i = 0; i < locos; i++) s.discard.push('loco');
      s.claimed[route.id] = s.current;
      p.wagons -= route.length;
      p.routePoints += ROUTE_POINTS[route.length];
      s.passStreak = 0;
      log(s, s.current, `${p.name} conquistou ${routeName(route)} (+${ROUTE_POINTS[route.length]} pts).`);
      // o descarte pode destravar uma mesa incompleta
      refillMarket(s);
      endTurn(s);
      return;
    }
    case 'drawTickets': {
      if (s.phase !== 'turn') fail('Comprar objetivos precisa ser a única ação do turno.');
      if (!s.ticketDeck.length) fail('Não há mais objetivos no baralho.');
      s.offer = s.ticketDeck.splice(0, 3);
      s.phase = 'tickets';
      p.stats.ticketDraws++;
      log(s, s.current, `${p.name} comprou novos objetivos.`);
      return;
    }
    case 'pass': {
      if (!canPass(s)) fail('Ainda há jogadas possíveis.');
      s.passStreak++;
      log(s, s.current, `${p.name} passou a vez (sem jogadas).`);
      endTurn(s);
      return;
    }
  }
}

export type ApplyResult = { ok: true; state: GameState } | { ok: false; error: string };

/**
 * Única porta de entrada para mudar o estado. `version` (opcional) rejeita
 * ações repetidas ou atrasadas, como um clique duplo.
 */
export function applyAction(state: GameState, action: Action, version?: number): ApplyResult {
  if (state.phase === 'over') return { ok: false, error: 'A partida já terminou.' };
  if (version !== undefined && version !== state.version) return { ok: false, error: 'Jogada repetida ignorada.' };
  const next = structuredClone(state);
  try {
    run(next, action);
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    throw e;
  }
  next.version++;
  return { ok: true, state: next };
}

// ---------- pontuação final ----------
export function computeResults(s: GameState): PlayerResult[] {
  const results: PlayerResult[] = s.players.map((p, i) => {
    const completed = p.tickets.filter((t) => ticketDone(s, i, t));
    const failed = p.tickets.filter((t) => !completed.includes(t));
    const sum = (ids: number[]) => ids.reduce((n, id) => n + TICKETS[id].points, 0);
    return {
      player: i, routePoints: p.routePoints, ticketPoints: sum(completed), penalty: sum(failed),
      longestLength: longestPath(routesOf(s, i)), longestBonus: 0, total: 0, completed, failed, rank: 0,
    };
  });
  const longest = Math.max(...results.map((r) => r.longestLength));
  for (const r of results) {
    if (longest > 0 && r.longestLength === longest) r.longestBonus = LONGEST_BONUS;
    r.total = r.routePoints + r.ticketPoints - r.penalty + r.longestBonus;
  }
  // desempate: mais objetivos concluídos, depois maior sequência
  const cmp = (a: PlayerResult, b: PlayerResult) =>
    b.total - a.total || b.completed.length - a.completed.length || b.longestLength - a.longestLength;
  results.sort(cmp);
  results.forEach((r, i) => {
    r.rank = i > 0 && cmp(results[i - 1], r) === 0 ? results[i - 1].rank : i + 1;
  });
  return results;
}

export const ticketLabel = (id: number) => `${cityName(TICKETS[id].a)} → ${cityName(TICKETS[id].b)}`;
