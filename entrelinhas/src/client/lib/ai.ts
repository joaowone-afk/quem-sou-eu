import type { Match } from '../../engine/types';
import type { ChoiceRequest, ClueReply, ClueRequest } from '../../engine/prompt';
import { choiceFromClaude, clueFromClaude, findClaude } from './claude';

export interface AiStatus { configured: boolean; needsCode: boolean; viaClaude?: boolean }
export class AiError extends Error { constructor(readonly code: string, message: string) { super(message); } }

/** Procura o Claude da página e, se não houver, o servidor do jogo. Sem nenhum dos dois, a IA aparece como não configurada. Nunca há resposta simulada. */
export async function aiStatus(): Promise<AiStatus> {
  if (await findClaude()) return { configured: true, needsCode: false, viaClaude: true };
  try {
    const r = await fetch('./api/ai/status');
    const d = await r.json();
    return { configured: r.ok && d.configured === true, needsCode: d.needsCode === true };
  } catch { return { configured: false, needsCode: false }; }
}

export async function aiClue(m: Match, hand: string[], code: string, signal: AbortSignal): Promise<ClueReply> {
  const told = m.history.filter((r) => r.ai).slice(-12);
  const req: ClueRequest = { hand, difficulty: m.config.difficulty, style: m.config.style, players: m.players.length, recentClues: told.map((t) => t.clue!), recentStyles: told.map((t) => t.ai!.style) };
  const claude = await findClaude();
  signal.throwIfAborted();
  return claude ? clueFromClaude(claude, req, signal) : post<ClueReply>('clue', req, code, signal);
}

/** Um jogador IA escolhe a carta que vai à mesa ou em qual carta votar. */
export async function aiChoice(req: ChoiceRequest, code: string, signal: AbortSignal): Promise<string> {
  const claude = await findClaude();
  return claude ? choiceFromClaude(claude, req, signal) : (await post<{ card: string }>('choose', req, code, signal)).card;
}

async function post<T>(path: 'clue' | 'choose', req: unknown, code: string, signal: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`./api/ai/${path}`, {
      method: 'POST', signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(150_000)]) : signal,
      headers: { 'Content-Type': 'application/json', ...(code ? { 'X-Codigo-IA': encodeURIComponent(code) } : {}) },
      body: JSON.stringify(req),
    });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new AiError('ai_offline', 'Sem conexão com o servidor do jogo.');
  }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.card) throw new AiError(d?.error?.code ?? 'not_configured', d?.error?.message ?? 'A IA ainda não foi configurada neste servidor.');
  return d;
}
