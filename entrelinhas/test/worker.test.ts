import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import worker from '../src/worker/index';
import { checkClue, chooseStyle } from '../src/engine/prompt';
import { STYLES } from '../src/engine/types';
import { mockApi } from './mock-api.mjs';

const HAND = ['001', '050', '099', '123', '150', '200'];
const ASSETS = { fetch: async (u: URL) => { const f = `public${u.pathname}`; return existsSync(f) ? new Response(readFileSync(f), { headers: { 'Content-Type': 'image/webp' } }) : new Response('x', { status: 404 }); } };
const ask = (env: object, body: unknown = {}, headers: Record<string, string> = {}) => worker.fetch(new Request('https://jogo.test/api/ai/clue', { method: 'POST', headers, body: JSON.stringify({ hand: HAND, difficulty: 'medio', style: 'poetico', players: 4, recentClues: [], recentStyles: [], ...(body as object) }) }), { ASSETS, ...env } as never);
const good = { imagem: '4', leitura: 'Vi uma cena.', pista: 'O silêncio também tem endereço' };
let api: Awaited<ReturnType<typeof mockApi>>;
const mock = async (f: Parameters<typeof mockApi>[0]) => { api = await mockApi(f); return { ANTHROPIC_API_KEY: 'chave-de-teste', ANTHROPIC_BASE_URL: api.url }; };
afterEach(() => { api?.close(); vi.restoreAllMocks(); });

describe('Narrador IA no servidor', () => {
  it('sem chave: avisa que não está configurado e não inventa pista', async () => {
    const s = await worker.fetch(new Request('https://jogo.test/api/ai/status'), { ASSETS } as never);
    expect(await s.json()).toEqual({ configured: false, needsCode: false });
    const r = await ask({}); expect(r.status).toBe(503);
    const d = await r.json() as any; expect(d.error.code).toBe('not_configured'); expect(d.clue).toBeUndefined();
  });

  it('envia as seis imagens reais ao modelo de visão e não vaza a chave', async () => {
    const env = await mock(() => ({ text: good }));
    const r = await ask(env, { recentClues: ['Pista antiga'] }), text = await r.text();
    expect(r.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ card: '123', clue: good.pista, style: 'poetico', reading: good.leitura });
    expect(text).not.toContain('chave-de-teste');
    const { body, headers } = api.calls[0], parts = body.messages[0].content, images = parts.filter((p: any) => p.type === 'image');
    expect(headers.authorization ?? headers['x-api-key']).toContain('chave-de-teste');
    expect(images.map((p: any) => p.source.data)).toEqual(HAND.map((id) => readFileSync(`public/cards/${id}.webp`).toString('base64')));
    expect(images.every((p: any) => p.source.media_type === 'image/webp')).toBe(true);
    const words = JSON.stringify(parts.filter((p: any) => p.type === 'text'));
    for (const id of HAND) expect(words).not.toContain(id); // nem o id da carta vai no texto
    expect(words).toContain('Pista antiga'); expect(words).toContain('Poético');
    expect(body.output_config.format.type).toBe('json_schema');
  });

  it('todas as combinações de estilo e dificuldade geram instruções próprias', async () => {
    const env = await mock(() => ({ text: good })), prompts = new Set<string>();
    for (const style of STYLES) for (const difficulty of ['facil', 'medio', 'dificil']) for (const players of [3, 8]) {
      expect((await ask(env, { style, difficulty, players })).status).toBe(200);
      prompts.add(api.calls.at(-1)!.body.messages[0].content.at(-1).text);
    }
    expect(prompts.size).toBe(36);
  });

  it('pista inválida ou repetida: tenta mais uma vez', async () => {
    const env = await mock((_, n) => ({ text: n === 1 ? { ...good, pista: 'pista ANTIGA!' } : good }));
    expect(((await (await ask(env, { recentClues: ['Pista antiga'] })).json()) as any).clue).toBe(good.pista);
    expect(api.calls.length).toBe(2);
  });

  it.each([['recusa', { stop: 'refusal' }], ['resposta cortada', { stop: 'max_tokens', text: '{"ima' }], ['fora do esquema', { stop: 'schema_enforcement_failed', text: 'oi' }], ['carta inexistente', { text: { ...good, imagem: '9' } }]])('%s: erro claro, sem pista falsa', async (_, reply) => {
    const r = await ask(await mock(() => reply)); expect(r.status).toBe(502);
    expect(((await r.json()) as any).error.code).toBe('ai_error');
  });
  it('chave recusada e limite de uso', async () => {
    const err = (status: number, type: string) => ({ status, json: { type: 'error', error: { type, message: 'x' } } });
    const a = await ask(await mock(() => err(401, 'authentication_error'))); expect(a.status).toBe(503); api.close();
    const b = await ask(await mock(() => err(429, 'rate_limit_error'))); expect(b.status).toBe(429);
  });
  it('jogador IA escolhe e vota com as imagens reais, sem saber mais do que uma pessoa', async () => {
    const env = await mock(() => ({ text: { imagem: '2' } }));
    const go = (body: object) => worker.fetch(new Request('https://jogo.test/api/ai/choose', { method: 'POST', body: JSON.stringify(body) }), { ASSETS, ...env } as never);
    for (const [task, cards] of [['pick', HAND], ['vote', HAND.slice(0, 2)], ['vote', [...HAND, '002', '003']]] as const) {
      expect(await (await go({ task, cards, clue: 'Quase lá' })).json()).toEqual({ card: cards[1] });
      const parts = api.calls.at(-1)!.body.messages[0].content;
      expect(parts.filter((p: any) => p.type === 'image').map((p: any) => p.source.data)).toEqual(cards.map((id) => readFileSync(`public/cards/${id}.webp`).toString('base64')));
      expect(parts.at(-1).text).toContain('Quase lá');
    }
    expect((await go({ task: 'pick', cards: ['001'], clue: 'x' })).status).toBe(400);
    expect((await go({ task: 'x', cards: HAND, clue: 'x' })).status).toBe(400);
  });
  it('recusa pedidos malformados, de outra origem ou acima do limite', async () => {
    const env = await mock(() => ({ text: good }));
    for (const bad of [{ hand: HAND.slice(1) }, { hand: [...HAND.slice(1), '050'] }, { hand: ['../x', ...HAND.slice(1)] }, { style: 'x' }, { players: 2 }]) expect((await ask(env, bad)).status).toBe(400);
    expect((await ask(env, {}, { Origin: 'https://outro.test' })).status).toBe(403);
    expect((await ask({ ...env, AI_LIMIT: { limit: async () => ({ success: false }) } })).status).toBe(429);
    expect(api.calls.length).toBe(0);
  });
  it('estilo variado não repete os últimos; pista é limpa e conferida', () => {
    for (let i = 0; i < 50; i++) expect(['poetico', 'cultural', 'emocional']).not.toContain(chooseStyle({ style: 'variado', recentStyles: ['poetico', 'cultural', 'emocional'] }));
    expect(checkClue('  “Quase  lá”  ', [])).toBe('Quase lá'); expect(checkClue('É a carta 3', [])).toBeNull(); expect(checkClue('x'.repeat(121), [])).toBeNull(); expect(checkClue('', [])).toBeNull();
  });
});
