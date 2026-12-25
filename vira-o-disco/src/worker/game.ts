/**
 * Regras do VIRA O DISCO. Módulo puro (sem rede nem relógio próprio): recebe o
 * estado, o papel já autenticado e o horário, e altera o estado ou lança GameError.
 */
import {
  BET_WINDOW_MS, FLIP_MS, LISTEN_MS, MAX_REPLAYS, SPOTIFY_LOAD_MS, TARGET_CARDS,
  other, roleTeam, teamRole,
  type Action, type Card, type GameView, type HistoryEntry, type JoinRole, type LobbyView,
  type Phase, type PublicCard, type Role, type RoundResult, type TeamId,
} from '../shared/types';
import { artistMatches, songMatches } from './match-text';

export class GameError extends Error {}
const fail = (msg: string): never => { throw new GameError(msg); };

export interface TeamState { name: string; token: string | null; coins: number; timeline: Card[] }
export interface Round {
  n: number; team: TeamId; card: Card;
  listenStartsAt: number; listenEndsAt: number; opened: boolean; replays: number; playIssue: boolean;
  slot: number | null; confirmAt: number;
  answer: { song: string; artist: string } | null;
  bet: boolean;
  result: RoundResult | null;
}
export interface State {
  code: string; createdAt: number; hostToken: string;
  /** Identificador anônimo do aparelho do host, usado só para não repetir cartas entre partidas. */
  hostId: string; djToken: string | null;
  teams: { 1: TeamState; 2: TeamState };
  phase: Phase; pausedAt: number | null;
  matchId: string | null; startedAt: number; starter: TeamId;
  round: Round | null; history: HistoryEntry[];
  /** Cartas já sorteadas nesta partida. As das partidas anteriores ficam no D1. */
  usedIds: string[];
  winner: 0 | 1 | 2 | null; endReason: 'target' | 'host' | null;
}

const newTeam = (id: TeamId): TeamState => ({ name: `TIME ${id}`, token: null, coins: 0, timeline: [] });

export function createState(code: string, hostToken: string, now: number, hostId = code): State {
  return {
    code, createdAt: now, hostToken, hostId, djToken: null, teams: { 1: newTeam(1), 2: newTeam(2) },
    phase: 'lobby', pausedAt: null, matchId: null, startedAt: 0, starter: 1,
    round: null, history: [], usedIds: [], winner: null, endReason: null,
  };
}

export function roleOf(s: State, token: string | null): Role | null {
  if (!token) return null;
  if (token === s.hostToken) return 'host';
  if (token === s.teams[1].token) return 'team1';
  if (token === s.teams[2].token) return 'team2';
  if (token === s.djToken) return 'dj';
  return null;
}

export function join(s: State, role: JoinRole, name: string | undefined, token: string): void {
  if (role === 'dj') {
    if (s.djToken) fail('Já existe um celular DJ nesta partida.');
    s.djToken = token;
    return;
  }
  const id = roleTeam(role) ?? fail('Time inválido.');
  const team = s.teams[id];
  if (team.token) fail(`O TIME ${id} já está ocupado.`);
  team.token = token;
  const clean = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (clean) team.name = clean;
}

/** `slot` = quantas cartas ficam antes da nova. Anos iguais valem dos dois lados. */
export function slotIsCorrect(timeline: { year: number }[], slot: number, year: number): boolean {
  const before = timeline[slot - 1];
  const after = timeline[slot];
  return (!before || before.year <= year) && (!after || year <= after.year);
}

export function trackId(text: string): string | null {
  return /^\s*(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})(?:[?#/].*)?\s*$/.exec(text)?.[1] ?? null;
}

/** Ações que precisam de uma carta nova do banco. O chamador sorteia e passa em `ctx.card`. */
export const needsCard = (a: Action) => a.a === 'round' || a.a === 'swapCard';

export interface Ctx { now: number; card?: Card; newId?: () => string }
export type Effect =
  | { e: 'matchStarted' } | { e: 'cardDrawn'; cardId: string } | { e: 'roundDone'; entry: HistoryEntry } | { e: 'matchEnded' } | { e: 'freed'; role: JoinRole };

/** O DJ, quando existe, lê e toca. Senão, é o celular do time da vez. */
const scannerRole = (s: State, r: Round): Role => (s.djToken ? 'dj' : teamRole(r.team));

function newRound(n: number, team: TeamId, card: Card): Round {
  return {
    n, team, card, listenStartsAt: 0, listenEndsAt: 0, opened: false, replays: 0, playIssue: false,
    slot: null, confirmAt: 0, answer: null, bet: false, result: null,
  };
}

function setListen(r: Round, startsAt: number) {
  r.listenStartsAt = startsAt;
  r.listenEndsAt = startsAt + LISTEN_MS;
}

function beginListen(s: State, r: Round, now: number) {
  s.phase = 'listen';
  r.opened = false;
  r.playIssue = false;
  setListen(r, now + FLIP_MS + SPOTIFY_LOAD_MS);
}

function finish(s: State, reason: 'target' | 'host') {
  const a = s.teams[1].timeline.length, b = s.teams[2].timeline.length;
  s.winner = a === b ? 0 : a > b ? 1 : 2;
  s.endReason = reason;
}

function betBlock(s: State, r: Round): string | null {
  if (s.phase !== 'listen' && s.phase !== 'place') return 'As apostas abrem quando a música tocar.';
  if (r.bet) return 'Esta rodada já tem uma aposta.';
  if (s.teams[other(r.team)].coins < 1) return 'Você precisa de 1 moeda para apostar.';
  if (s.teams[r.team].timeline.length === 0) return 'A primeira carta do adversário não pode ser errada: sem apostas.';
  return null;
}

export function apply(s: State, role: Role, act: Action, ctx: Ctx): Effect[] {
  const { now } = ctx;
  const host = () => { if (role !== 'host') fail('Só o host pode fazer isso.'); };
  const phase = (...p: Phase[]) => { if (!p.includes(s.phase)) fail('Essa ação não está disponível agora.'); };
  const round = () => s.round ?? fail('Nenhuma rodada em andamento.');
  const active = () => { const r = round(); if (role !== teamRole(r.team)) fail('Não é a vez do seu time.'); return r; };
  const scanner = () => {
    const r = round();
    if (role !== scannerRole(s, r)) fail('Este celular não é o leitor da rodada.');
    return r;
  };

  if (s.pausedAt !== null && !['resume', 'end', 'free', 'pause'].includes(act.a)) fail('A partida está pausada.');

  switch (act.a) {
    // ───────── controles do host ─────────
    case 'start':
      host(); phase('lobby');
      if (!s.teams[1].token || !s.teams[2].token) fail('Os dois times precisam estar conectados.');
      s.matchId = ctx.newId!();
      s.startedAt = now;
      s.phase = 'ready';
      return [{ e: 'matchStarted' }];

    case 'round': {
      host(); phase('ready', 'reveal');
      if (s.winner !== null) { s.phase = 'ended'; return []; }
      const prev = s.round;
      const card = ctx.card ?? fail('Sem carta para sortear.');
      s.round = newRound(prev ? prev.n + 1 : 1, prev ? other(prev.team) : s.starter, card);
      s.usedIds.push(card.id);
      s.phase = 'scan';
      return [{ e: 'cardDrawn', cardId: card.id }];
    }

    case 'swapCard': {
      host(); phase('scan', 'listen', 'place');
      const r = round();
      const card = ctx.card ?? fail('Sem carta para sortear.');
      // Mesma rodada e mesmo time; uma aposta em aberto é devolvida.
      s.round = newRound(r.n, r.team, card);
      s.usedIds.push(card.id);
      s.phase = 'scan';
      return [{ e: 'cardDrawn', cardId: card.id }];
    }

    case 'skipScan':
      host(); phase('scan');
      beginListen(s, round(), now);
      return [];

    case 'reveal': {
      host(); phase('review');
      const r = round();
      const opp = other(r.team);
      const correct = slotIsCorrect(s.teams[r.team].timeline, r.slot!, r.card.year);
      const songOk = !!r.answer && act.songOk === true;
      const artistOk = !!r.answer && act.artistOk === true;
      const coin = songOk && artistOk;
      let cardTo: TeamId | null = null;
      if (correct) {
        s.teams[r.team].timeline.splice(r.slot!, 0, r.card);
        cardTo = r.team;
      } else if (r.bet) {
        const tl = s.teams[opp].timeline;
        const i = tl.findIndex((c) => c.year > r.card.year);
        tl.splice(i < 0 ? tl.length : i, 0, r.card);
        cardTo = opp;
      }
      if (coin) s.teams[r.team].coins += 1;
      if (r.bet) s.teams[opp].coins -= 1;
      r.result = {
        correct, coin, songOk, artistOk, bet: r.bet, cardTo,
        outcome: correct ? 'kept' : r.bet ? 'stolen' : 'discarded',
      };
      const entry: HistoryEntry = { ...r.result, n: r.n, team: r.team, card: pub(r.card), answer: r.answer };
      s.history.push(entry);
      s.phase = 'reveal';
      const fx: Effect[] = [{ e: 'roundDone', entry }];
      if (cardTo && s.teams[cardTo].timeline.length >= TARGET_CARDS) {
        finish(s, 'target');
        fx.push({ e: 'matchEnded' });
      }
      return fx;
    }

    case 'pause':
      host(); phase('ready', 'scan', 'listen', 'place', 'review', 'reveal');
      s.pausedAt ??= now;
      return [];

    case 'resume': {
      host();
      if (s.pausedAt === null) fail('A partida não está pausada.');
      const d = now - s.pausedAt!;
      if (s.round) {
        s.round.listenStartsAt += d; s.round.listenEndsAt += d; s.round.confirmAt += d;
      }
      s.pausedAt = null;
      return [];
    }

    case 'end': {
      host(); phase('ready', 'scan', 'listen', 'place', 'review', 'reveal');
      s.pausedAt = null;
      s.phase = 'ended';
      if (s.winner !== null) return []; // já decidida por 10 cartas
      finish(s, 'host');
      return [{ e: 'matchEnded' }];
    }

    case 'rematch':
      host(); phase('ended');
      for (const id of [1, 2] as const) { s.teams[id].coins = 0; s.teams[id].timeline = []; }
      // O outro time começa.
      Object.assign(s, {
        phase: 'lobby', round: null, history: [], usedIds: [], winner: null, endReason: null, matchId: null, starter: other(s.starter),
      } satisfies Partial<State>);
      return [];

    case 'free':
      host();
      if (act.role === 'dj') s.djToken = null;
      else {
        const id = roleTeam(act.role) ?? fail('Time inválido.');
        s.teams[id].token = null;
      }
      return [{ e: 'freed', role: act.role }];

    // ───────── aparelho leitor (time da vez ou DJ) ─────────
    case 'scan': {
      phase('scan');
      const r = scanner();
      const id = trackId(String(act.text));
      if (!id) fail('Este QR Code não é de uma carta. Aponte para a carta na tela do host.');
      if (id !== trackId(r.card.spotifyUrl)) fail('Essa não é a carta desta rodada.');
      beginListen(s, r, now);
      return [];
    }

    case 'opened': {
      phase('listen');
      const r = scanner();
      if (r.opened) return [];
      r.opened = true;
      setListen(r, now + SPOTIFY_LOAD_MS);
      return [];
    }

    case 'playIssue':
      phase('listen');
      scanner().playIssue = true;
      return [];

    case 'replay': {
      phase('listen');
      const r = round();
      if (role !== 'host') scanner();
      if (r.replays >= MAX_REPLAYS) fail('Limite de repetições desta rodada atingido.');
      r.replays += 1;
      beginListen(s, r, now);
      return [];
    }

    // ───────── time da vez ─────────
    case 'listenDone': {
      phase('listen');
      const r = round();
      if (role !== 'host') {
        active();
        if (now < r.listenEndsAt - 400) fail('A música ainda está tocando.');
      }
      s.phase = 'place';
      return [];
    }

    case 'answer': {
      phase('place');
      const r = active();
      if (r.answer) fail('A resposta desta rodada já foi enviada.');
      const song = String(act.song ?? '').trim().slice(0, 80);
      const artist = String(act.artist ?? '').trim().slice(0, 80);
      if (!song || !artist) fail('Preencha a música e o artista.');
      r.answer = { song, artist };
      return [];
    }

    case 'slot': {
      phase('place');
      const r = active();
      const n = s.teams[r.team].timeline.length;
      if (!Number.isInteger(act.slot) || act.slot < 0 || act.slot > n) fail('Posição inválida.');
      if (act.slot === r.slot) return [];
      r.slot = act.slot;
      // Dá tempo para o adversário reagir. Vale mesmo se ele já apostou, para não denunciar a aposta.
      r.confirmAt = n > 0 && s.teams[other(r.team)].coins > 0 ? now + BET_WINDOW_MS : now;
      return [];
    }

    case 'confirm': {
      phase('place');
      const r = active();
      if (r.slot === null) fail('Escolha uma posição na linha do tempo.');
      if (now < r.confirmAt - 150) fail('Aguarde: o adversário ainda pode apostar.');
      s.phase = 'review';
      return [];
    }

    // ───────── time adversário ─────────
    case 'bet': {
      const r = round();
      if (role !== teamRole(other(r.team))) fail('Só o time adversário pode apostar.');
      const block = betBlock(s, r);
      if (block) fail(block);
      r.bet = true;
      return [];
    }

    default:
      return fail('Ação desconhecida.');
  }
}

const pub = (c: Card): PublicCard => ({ id: c.id, title: c.title, artist: c.artist, year: c.year, genre: c.genre });

export function lobbyView(s: State): LobbyView {
  return {
    code: s.code,
    started: s.phase !== 'lobby',
    free: { team1: !s.teams[1].token, team2: !s.teams[2].token, dj: !s.djToken },
    names: [s.teams[1].name, s.teams[2].name],
  };
}

/** Estado personalizado: o que um aparelho não pode saber simplesmente não é enviado. */
export function viewFor(s: State, role: Role, online: Set<Role>, now: number): GameView {
  const isHost = role === 'host';
  const team = (id: TeamId) => ({
    id, name: s.teams[id].name, claimed: !!s.teams[id].token, connected: online.has(teamRole(id)),
    coins: s.teams[id].coins, timeline: s.teams[id].timeline.map(pub),
  });
  const r = s.round;
  const revealed = !!r?.result;
  let round: GameView['round'] = null;
  if (r) {
    const scan = scannerRole(s, r);
    const isBettor = role === teamRole(other(r.team));
    const block = isBettor ? betBlock(s, r) : null;
    round = {
      n: r.n, team: r.team, scanner: scan,
      listenStartsAt: r.listenStartsAt, listenEndsAt: r.listenEndsAt,
      replaysLeft: MAX_REPLAYS - r.replays, playIssue: r.playIssue,
      slot: r.slot, confirmAt: r.confirmAt, answered: !!r.answer,
      bet: revealed || isHost || isBettor ? r.bet : null,
      canBet: isBettor && !block && s.pausedAt === null, betBlock: block,
      card: revealed || isHost ? pub(r.card) : null,
      cardNumber: isHost ? r.card.number : null,
      track: isHost || (role === scan && s.phase === 'listen')
        ? { url: r.card.spotifyUrl, uri: r.card.spotifyUri } : null,
      answer: revealed || isHost || role === teamRole(r.team) ? r.answer : null,
      suggest: isHost && r.answer
        ? { song: songMatches(r.answer.song, r.card.title), artist: artistMatches(r.answer.artist, r.card.artist) } : null,
      result: r.result,
    };
  }
  return {
    code: s.code, me: role, phase: s.phase, paused: s.pausedAt !== null, serverNow: now,
    hostConnected: online.has('host'), dj: { claimed: !!s.djToken, connected: online.has('dj') },
    teams: [team(1), team(2)], round, history: isHost ? s.history : [],
    winner: s.winner, endReason: s.endReason,
  };
}
