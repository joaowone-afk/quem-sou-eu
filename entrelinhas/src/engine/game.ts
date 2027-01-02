import { ALL_CARDS, HAND_SIZE, shuffle } from './deck';
import { scoreRound } from './scoring';
import { RuleError, type Action, type Match, type MatchConfig, type Narrator, type Player, type PlayerId, type PlayerSetup, type Round } from './types';

export const TRACK = 30;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const MAX_ROUNDS = 30;
export const CLUE_MAX = 120;

const assert: (ok: unknown, msg: string) => asserts ok = (ok, msg) => { if (!ok) throw new RuleError(msg); };

export function createMatch(setup: PlayerSetup[], config: MatchConfig, seed: number): Match {
  assert(setup.length >= MIN_PLAYERS && setup.length <= MAX_PLAYERS, `A partida precisa de ${MIN_PLAYERS} a ${MAX_PLAYERS} jogadores.`);
  const names = setup.map((p) => p.name.trim().toLocaleLowerCase('pt-BR'));
  assert(names.every(Boolean), 'Todos os jogadores precisam de um nome.');
  assert(new Set(names).size === names.length, 'Cada jogador precisa de um nome diferente.');
  assert(setup.some((p) => !p.ai), 'A partida precisa de pelo menos uma pessoa.');
  assert(config.rounds === null || (Number.isInteger(config.rounds) && config.rounds >= 1 && config.rounds <= MAX_ROUNDS), 'Número de rodadas inválido.');

  const m: Match = {
    version: 1, id: seed.toString(36), rng: seed >>> 0, config, aiHand: [], deck: [], discard: [], nextNarrator: 0, phase: 'narrate', history: [],
    players: setup.map((p, i): Player => ({ ...p, name: p.name.trim(), id: `p${i + 1}`, hand: [], score: 0 })),
    round: undefined as unknown as Round,
  };
  m.deck = shuffle(m, ALL_CARDS);
  for (let i = 0; i < HAND_SIZE; i++) for (const p of m.players) p.hand.push(m.deck.pop()!);
  startRound(m, 1);
  return m;
}

/** A IA narra esta rodada? */
export function isAiRound(config: MatchConfig, n: number): boolean {
  switch (config.narrator) {
    case 'human': return false;
    case 'ai': return true;
    case 'alternate': return n % 2 === 0;
    case 'custom': return config.aiRounds.includes(n);
  }
}

export const narratorId = (r: Round): PlayerId | null => (r.narrator.kind === 'human' ? r.narrator.playerId : null);
export const playerById = (m: Match, id: PlayerId) => m.players.find((p) => p.id === id)!;
/** Dono de uma carta da mesa: um jogador, ou "ai". */
export const ownerOf = (r: Round, card: string): PlayerId | 'ai' =>
  card === r.narratorCard ? (narratorId(r) ?? 'ai') : Object.keys(r.picks).find((p) => r.picks[p] === card)!;
export const isOver = (m: Match) => m.players.some((p) => p.score >= TRACK) || (m.config.rounds !== null && m.round.number >= m.config.rounds);

/** Participantes da rodada (sem o narrador), começando pelo jogador seguinte a ele. As IAs agem depois das pessoas. */
function guessers(m: Match, narrator: Narrator, n: number): PlayerId[] {
  const start = narrator.kind === 'human' ? m.players.findIndex((p) => p.id === narrator.playerId) + 1 : (n - 1) % m.players.length;
  const order = m.players.map((_, i) => m.players[(start + i) % m.players.length]).filter((p) => narrator.kind === 'ai' || p.id !== narrator.playerId);
  return [...order.filter((p) => !p.ai), ...order.filter((p) => p.ai)].map((p) => p.id);
}

/** Próxima pessoa na ordem de narração, pulando jogadores IA. */
export function nextPerson(m: Match): Player {
  for (let i = 0; ; i++) { const p = m.players[(m.nextNarrator + i) % m.players.length]; if (!p.ai) return p; }
}

function nextNarrator(m: Match): Narrator {
  const p = m.players[m.nextNarrator];
  m.nextNarrator = (m.nextNarrator + 1) % m.players.length;
  return { kind: 'human', playerId: p.id };
}

function startRound(m: Match, n: number) {
  const ai = isAiRound(m.config, n);
  const narrator: Narrator = ai ? { kind: 'ai' } : nextNarrator(m);
  if (ai) refill(m, m.aiHand);
  m.round = { number: n, narrator, clue: null, narratorCard: null, picks: {}, table: [], votes: {}, queue: [], result: null };
  m.phase = ai ? 'ai' : 'narrate';
}

function refill(m: Match, hand: string[]) {
  while (hand.length < HAND_SIZE) {
    if (!m.deck.length) { m.deck = shuffle(m, m.discard); m.discard = []; }
    assert(m.deck.length, 'Não há cartas suficientes.');
    hand.push(m.deck.pop()!);
  }
}

const take = (hand: string[], card: string) => { const i = hand.indexOf(card); assert(i >= 0, 'Esta carta não está na sua mão.'); hand.splice(i, 1); };
const cleanClue = (s: string) => { const c = s.replace(/\s+/g, ' ').trim(); assert(c, 'Escreva uma pista.'); assert(c.length <= CLUE_MAX, `A pista pode ter até ${CLUE_MAX} caracteres.`); return c; };

/** Aplica uma ação e devolve a nova partida. Ações fora das regras lançam RuleError e não mudam nada. */
export function apply(prev: Match, a: Action): Match {
  const m = structuredClone(prev);
  const r = m.round;
  const act = (id: PlayerId) => { assert(r.queue[0] === id, 'Não é a sua vez, ou você já confirmou.'); r.queue.shift(); };

  switch (a.type) {
    case 'clue': {
      assert(m.phase === 'narrate' && r.narrator.kind === 'human', 'Agora não é hora de criar a pista.');
      assert(r.narrator.playerId === a.playerId, 'Só o narrador cria a pista.');
      r.clue = cleanClue(a.clue);
      take(playerById(m, a.playerId).hand, a.card);
      r.narratorCard = a.card;
      if (a.ai) r.ai = a.ai;
      r.queue = guessers(m, r.narrator, r.number);
      m.phase = 'choose';
      break;
    }
    case 'aiClue': {
      assert(m.phase === 'ai', 'Esta rodada não é da IA.');
      r.clue = cleanClue(a.clue);
      take(m.aiHand, a.card);
      r.narratorCard = a.card;
      r.ai = { style: a.style, reading: a.reading };
      r.queue = guessers(m, r.narrator, r.number);
      m.phase = 'choose';
      break;
    }
    case 'aiToHuman':
      assert(m.phase === 'ai' || (m.phase === 'narrate' && r.narrator.kind === 'human' && playerById(m, r.narrator.playerId).ai), 'Esta rodada não é da IA.');
      m.nextNarrator = m.players.indexOf(nextPerson(m));
      r.narrator = nextNarrator(m);
      m.phase = 'narrate';
      break;
    case 'pick': {
      assert(m.phase === 'choose', 'Agora não é hora de escolher cartas.');
      act(a.playerId);
      take(playerById(m, a.playerId).hand, a.card);
      r.picks[a.playerId] = a.card;
      if (!r.queue.length) { r.table = shuffle(m, [r.narratorCard!, ...Object.values(r.picks)]); m.phase = 'reveal'; }
      break;
    }
    case 'openVoting':
      assert(m.phase === 'reveal', 'As cartas ainda não foram reveladas.');
      r.queue = guessers(m, r.narrator, r.number);
      m.phase = 'vote';
      break;
    case 'vote': {
      assert(m.phase === 'vote', 'A votação não está aberta.');
      assert(a.playerId !== narratorId(r), 'O narrador não vota.');
      assert(r.table.includes(a.card), 'Esta carta não está na mesa.');
      assert(r.picks[a.playerId] !== a.card, 'Você não pode votar na própria carta.');
      act(a.playerId);
      r.votes[a.playerId] = a.card;
      if (!r.queue.length) {
        r.result = scoreRound({ players: m.players.map((p) => p.id), narratorId: narratorId(r), narratorCard: r.narratorCard!, picks: r.picks, votes: r.votes });
        for (const p of m.players) p.score += r.result.gains[p.id].total;
        m.phase = 'result';
      }
      break;
    }
    case 'next': {
      assert(m.phase === 'result', 'A rodada ainda não terminou.');
      const over = isOver(m);
      m.history.push(r);
      // As cartas desta rodada só voltam se o baralho e o descarte anteriores acabarem.
      if (!over) {
        const missing = m.players.reduce((n, p) => n + HAND_SIZE - p.hand.length, 0);
        const scarce = m.deck.length + m.discard.length < missing;
        if (scarce) m.discard.push(...r.table);
        for (const p of m.players) refill(m, p.hand);
        if (!scarce) m.discard.push(...r.table);
      }
      if (over) m.phase = 'final'; else startRound(m, r.number + 1);
      break;
    }
  }
  return m;
}
