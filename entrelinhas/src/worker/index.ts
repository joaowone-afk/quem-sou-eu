import { clueRequest, createClue, AiFailure } from './narrator';

export interface Env {
  ASSETS: Fetcher;
  /** Segredo. Nunca sai do servidor. Sem ele, o modo Narrador IA fica desligado. */
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_MODEL?: string;
  /** Só para testes locais com um servidor de API simulado. */
  ANTHROPIC_BASE_URL?: string;
  /** Opcional: exige um código antes de gastar créditos da API. */
  AI_ACCESS_CODE?: string;
  AI_LIMIT?: RateLimit;
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (code: string, message: string, status: number) => json({ error: { code, message } }, status);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);

    if (url.pathname === '/api/ai/status' && req.method === 'GET')
      return json({ configured: Boolean(env.ANTHROPIC_API_KEY), needsCode: Boolean(env.AI_ACCESS_CODE) });

    if (url.pathname === '/api/ai/clue' && req.method === 'POST') {
      if (!env.ANTHROPIC_API_KEY) return fail('not_configured', 'O Narrador IA ainda não foi configurado neste servidor.', 503);
      const origin = req.headers.get('Origin');
      if (origin && origin !== url.origin) return fail('forbidden', 'Origem não permitida.', 403);
      if (env.AI_LIMIT && !(await env.AI_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' })).success)
        return fail('rate_limited', 'Muitas pistas em pouco tempo. Espere um minuto e tente de novo.', 429);
      if (env.AI_ACCESS_CODE && !(await sameText(decode(req.headers.get('X-Codigo-IA')), env.AI_ACCESS_CODE)))
        return fail('bad_code', 'Código de acesso da IA ausente ou incorreto. Informe-o em Configurações.', 401);

      const body = await req.text();
      if (body.length > 8000) return fail('invalid', 'Pedido grande demais.', 413);
      let raw: unknown;
      try { raw = JSON.parse(body); } catch { return fail('invalid', 'Pedido inválido.', 400); }
      const parsed = clueRequest.safeParse(raw);
      if (!parsed.success) return fail('invalid', 'Pedido inválido.', 400);

      try {
        return json(await createClue(env, url.origin, parsed.data));
      } catch (e) {
        if (e instanceof AiFailure) return fail(e.code, e.message, e.status);
        console.error('Falha inesperada no narrador IA', e instanceof Error ? e.name : typeof e);
        return fail('ai_error', 'O Narrador IA não conseguiu criar a pista agora.', 502);
      }
    }
    return fail('not_found', 'Endereço não encontrado.', 404);
  },
} satisfies ExportedHandler<Env>;

/** Compara resumos de tamanho fixo, sem revelar por tempo onde os textos diferem. */
async function sameText(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}

const decode = (v: string | null) => { try { return decodeURIComponent(v ?? ''); } catch { return ''; } };
