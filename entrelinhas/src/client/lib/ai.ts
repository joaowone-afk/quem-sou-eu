import type { Match, Style } from '../../engine/types';

export interface AiStatus { configured: boolean; needsCode: boolean }
export class AiError extends Error { constructor(readonly code: string, message: string) { super(message); } }

/** Sem servidor, ou sem chave no servidor, a IA aparece como não configurada. Nunca há resposta simulada. */
export async function aiStatus(): Promise<AiStatus> {
  try {
    const r = await fetch('./api/ai/status');
    const d = await r.json();
    return { configured: r.ok && d.configured === true, needsCode: d.needsCode === true };
  } catch { return { configured: false, needsCode: false }; }
}

export async function aiClue(m: Match, code: string, signal: AbortSignal): Promise<{ card: string; clue: string; style: Style; reading: string }> {
  const told = m.history.filter((r) => r.narrator.kind === 'ai').slice(-12);
  let r: Response;
  try {
    r = await fetch('./api/ai/clue', {
      method: 'POST', signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(150_000)]) : signal,
      headers: { 'Content-Type': 'application/json', ...(code ? { 'X-Codigo-IA': encodeURIComponent(code) } : {}) },
      body: JSON.stringify({ hand: m.aiHand, difficulty: m.config.difficulty, style: m.config.style, players: m.players.length, recentClues: told.map((t) => t.clue), recentStyles: told.map((t) => t.ai!.style) }),
    });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new AiError('ai_offline', 'Sem conexão com o servidor do jogo.');
  }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.clue) throw new AiError(d?.error?.code ?? 'not_configured', d?.error?.message ?? 'O Narrador IA ainda não foi configurado neste servidor.');
  return d;
}
