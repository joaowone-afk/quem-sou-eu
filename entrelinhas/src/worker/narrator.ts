import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import * as z from 'zod/v4';
import { HAND_SIZE, isCard } from '../engine/deck';
import { STYLES } from '../engine/types';
import { CLUE_MAX } from '../engine/game';
import { buildChoice, buildPrompt, checkClue, chooseStyle, SYSTEM, type ChoiceRequest, type ClueReply, type ClueRequest } from '../engine/prompt';
import type { Env } from './index';

const DEFAULT_MODEL = 'claude-opus-5-6';

export const clueRequest = z.object({
  hand: z.array(z.string().refine(isCard)).length(HAND_SIZE).refine((h) => new Set(h).size === h.length),
  difficulty: z.enum(['facil', 'medio', 'dificil']),
  style: z.enum([...STYLES, 'variado']),
  players: z.number().int().min(3).max(8),
  recentClues: z.array(z.string().max(CLUE_MAX)).max(12),
  recentStyles: z.array(z.enum(STYLES)).max(12),
});

export const choiceRequest = z.object({
  task: z.enum(['pick', 'vote']),
  clue: z.string().min(1).max(CLUE_MAX),
  cards: z.array(z.string().refine(isCard)).min(2).max(8).refine((h) => new Set(h).size === h.length),
});
const chosen = (n: number) => z.object({ imagem: z.enum(Array.from({ length: n }, (_, i) => String(i + 1))).describe('Número da imagem escolhida') });

const answer = z.object({
  imagem: z.enum(['1', '2', '3', '4', '5', '6']).describe('Número da imagem escolhida'),
  leitura: z.string().describe('O que você viu na imagem e por que a pista combina com ela, em até duas frases. Os jogadores leem isto depois da revelação.'),
  pista: z.string().describe('A pista, com no máximo 90 caracteres'),
});

export class AiFailure extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const loadImages = (env: Env, origin: string, ids: string[]) => Promise.all(ids.map(async (id) => {
  const res = await env.ASSETS.fetch(new URL(`/cards/${id}.webp`, origin));
  if (!res.ok || !res.headers.get('Content-Type')?.startsWith('image/')) throw new AiFailure('ai_error', 'Não foi possível abrir as imagens das cartas.', 500);
  return toBase64(await res.arrayBuffer());
}));
const connect = (env: Env) => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1, timeout: 60_000 });

/** Um jogador IA escolhe uma carta da mão ou vota em uma carta da mesa. */
export async function createChoice(env: Env, origin: string, req: ChoiceRequest): Promise<{ card: string }> {
  const images = await loadImages(env, origin, req.cards);
  const reply = await ask(connect(env), env.ANTHROPIC_MODEL || DEFAULT_MODEL, images, undefined, buildChoice(req), chosen(images.length));
  if (!reply) throw new AiFailure('ai_error', 'O jogador IA não conseguiu se decidir desta vez.', 502);
  return { card: req.cards[Number(reply.imagem) - 1] };
}

/** Envia as seis imagens reais da mão da IA ao modelo de visão e devolve a carta e a pista escolhidas. */
export async function createClue(env: Env, origin: string, req: ClueRequest): Promise<ClueReply> {
  const images = await loadImages(env, origin, req.hand), style = chooseStyle(req), client = connect(env);

  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await ask(client, env.ANTHROPIC_MODEL || DEFAULT_MODEL, images, SYSTEM, buildPrompt(req, style), answer);
    const clue = reply && checkClue(reply.pista, req.recentClues);
    if (reply && clue) return { card: req.hand[Number(reply.imagem) - 1], clue, style, reading: reply.leitura.trim().slice(0, 600) };
  }
  throw new AiFailure('ai_error', 'O Narrador IA não encontrou uma boa pista desta vez.', 502);
}

async function ask<T extends z.ZodType>(client: Anthropic, model: string, images: string[], system: string | undefined, prompt: string, schema: T): Promise<z.infer<T> | null> {
  try {
    const msg = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      // Se os filtros de segurança recusarem o pedido, a própria API tenta outro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
      ...(system ? { system } : {}),
      messages: [{
        role: 'user',
        content: [
          ...images.flatMap((data, i) => [
            { type: 'text' as const, text: `Imagem ${i + 1}:` },
            { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/webp' as const, data } },
          ]),
          { type: 'text' as const, text: prompt },
        ],
      }],
    });
    // "refusal", "max_tokens" e "schema_enforcement_failed" não trazem uma resposta utilizável.
    return msg.stop_reason === 'end_turn' ? msg.parsed_output : null;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      throw new AiFailure('not_configured', 'A chave da IA configurada no servidor não foi aceita. Confira a configuração.', 503);
    if (e instanceof Anthropic.RateLimitError) throw new AiFailure('rate_limited', 'O serviço de IA está no limite de uso. Espere um pouco e tente de novo.', 429);
    if (e instanceof Anthropic.APIConnectionError) throw new AiFailure('ai_offline', 'Não foi possível falar com o serviço de IA.', 504);
    if (e instanceof Anthropic.APIError) {
      console.error('Erro da API de IA', e.status, e.type);
      throw new AiFailure('ai_error', 'O serviço de IA recusou o pedido ou está instável.', 502);
    }
    if (e instanceof Anthropic.AnthropicError) return null; // resposta fora do formato: vale nova tentativa
    throw e;
  }
}
