export type TeamId = 1 | 2;
/** 'dj' é um aparelho opcional que só lê os QR Codes e toca as músicas. */
export type Role = 'host' | 'team1' | 'team2' | 'dj';
export type JoinRole = Exclude<Role, 'host'>;
export type Phase =
  | 'lobby'   // esperando os times
  | 'ready'   // partida iniciada, esperando a 1ª rodada
  | 'scan'    // lendo o QR Code da carta
  | 'listen'  // "vire o celular" + 10 s de música
  | 'place'   // resposta, posição e apostas
  | 'review'  // posição confirmada, host confere e revela
  | 'reveal'  // resultado na tela
  | 'ended';

export const TARGET_CARDS = 10;
export const LISTEN_MS = 10_000;
/** Animação "VIRE O CELULAR!" antes de abrir o Spotify. */
export const FLIP_MS = 3_000;
/** Folga para o Spotify abrir antes de os 10 s começarem. */
export const SPOTIFY_LOAD_MS = 2_500;
/** Depois de cada escolha de posição, tempo mínimo para o adversário apostar. */
export const BET_WINDOW_MS = 5_000;
export const MAX_REPLAYS = 2;
/** Uma carta não volta ao sorteio durante este número de partidas seguidas do mesmo host. */
export const NO_REPEAT_MATCHES = 5;

export interface PublicCard { id: string; title: string; artist: string; year: number; genre: string }
export interface Card extends PublicCard { number: number; spotifyUrl: string; spotifyUri: string }
export type Outcome = 'kept' | 'stolen' | 'discarded';

export interface RoundResult {
  correct: boolean;
  outcome: Outcome;
  /** Time que ficou com a carta. */
  cardTo: TeamId | null;
  bet: boolean;
  coin: boolean;
  songOk: boolean;
  artistOk: boolean;
}
export interface HistoryEntry extends RoundResult {
  n: number; team: TeamId; card: PublicCard; answer: { song: string; artist: string } | null;
}
export interface TeamView {
  id: TeamId; name: string; claimed: boolean; connected: boolean; coins: number; timeline: PublicCard[];
}
export interface RoundView {
  n: number;
  team: TeamId;
  scanner: Role;
  listenStartsAt: number;
  listenEndsAt: number;
  replaysLeft: number;
  playIssue: boolean;
  slot: number | null;
  /** Antes deste horário a posição ainda não pode ser confirmada. */
  confirmAt: number;
  answered: boolean;
  /** Só host e time apostador recebem antes da revelação. */
  bet: boolean | null;
  canBet: boolean;
  betBlock: string | null;
  /** Só host (sempre) e todos (após a revelação). */
  card: PublicCard | null;
  /** Só o host. */
  cardNumber: number | null;
  /** Host sempre; aparelho leitor só depois de escanear. */
  track: { url: string; uri: string } | null;
  answer: { song: string; artist: string } | null;
  /** Só o host: sugestão automática de validação. */
  suggest: { song: boolean; artist: boolean } | null;
  result: RoundResult | null;
}
export interface GameView {
  code: string;
  me: Role;
  phase: Phase;
  paused: boolean;
  serverNow: number;
  hostConnected: boolean;
  dj: { claimed: boolean; connected: boolean };
  teams: [TeamView, TeamView];
  round: RoundView | null;
  history: HistoryEntry[];
  winner: 0 | 1 | 2 | null;
  endReason: 'target' | 'host' | null;
}
export interface LobbyView {
  code: string;
  started: boolean;
  free: Record<JoinRole, boolean>;
  names: [string, string];
}

export type Action =
  | { a: 'start' } | { a: 'round' } | { a: 'pause' } | { a: 'resume' } | { a: 'end' } | { a: 'rematch' }
  | { a: 'free'; role: JoinRole }
  | { a: 'skipScan' } | { a: 'swapCard' }
  | { a: 'reveal'; songOk: boolean; artistOk: boolean }
  | { a: 'scan'; text: string } | { a: 'opened' } | { a: 'replay' } | { a: 'playIssue' } | { a: 'listenDone' }
  | { a: 'answer'; song: string; artist: string }
  | { a: 'slot'; slot: number } | { a: 'confirm' } | { a: 'bet' };

export type ClientMsg =
  | { t: 'hello'; token: string | null }
  | { t: 'join'; role: JoinRole; name?: string }
  | { t: 'act'; rid: number; act: Action };
export type ServerMsg =
  | { t: 'state'; state: GameView }
  | { t: 'lobby'; lobby: LobbyView }
  | { t: 'joined'; token: string; role: JoinRole }
  | { t: 'ack'; rid: number; error?: string }
  | { t: 'error'; error: string; code?: 'no_room' | 'bad_token' | 'taken' };

export const teamRole = (t: TeamId): 'team1' | 'team2' => (t === 1 ? 'team1' : 'team2');
export const roleTeam = (r: Role): TeamId | null => (r === 'team1' ? 1 : r === 'team2' ? 2 : null);
export const other = (t: TeamId): TeamId => (t === 1 ? 2 : 1);
