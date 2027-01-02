// Narrador IA dentro do claude.ai: a página pede a pista ao Claude pela conta de quem está jogando, sem chave.
import { buildChoice, buildPrompt, checkClue, chooseStyle, SYSTEM, type ChoiceRequest, type ClueReply, type ClueRequest } from '../../engine/prompt';
import { AiError } from './ai';
import { cardSrc } from './look';

interface Sample {
  json(input: string, options: { images: Blob[]; signal: AbortSignal; cache: false }): Promise<unknown>;
  limits(): Promise<{ images?: { maxCount: number } }>;
}
declare global { interface Window { claude?: { use(name: string): Promise<unknown> } } }

/** O Claude com suporte a imagens, ou null quando a página não está dentro do claude.ai. */
export async function findClaude(): Promise<{ sample: Sample; maxImages: number } | null> {
  const sample = (await window.claude?.use('sample').catch(() => null)) as Sample | null | undefined;
  const images = sample && (await sample.limits().catch(() => null))?.images;
  return sample && images ? { sample, maxImages: images.maxCount } : null;
}

/** As ilustrações originais, na ordem. Se couberem menos imagens por pedido, junta algumas lado a lado. */
async function pictures(hand: string[], max: number): Promise<{ blobs: Blob[]; guide: string }> {
  const cards = await Promise.all(hand.map(async (id) => { const r = await fetch(cardSrc(id)); if (!r.ok) throw new AiError('ai_error', 'Não foi possível abrir as imagens das cartas.'); return r.blob(); }));
  if (max >= cards.length) return { blobs: cards.map((b) => new Blob([b], { type: 'image/webp' })), guide: `As imagens anexadas estão em ordem, da imagem 1 à imagem ${cards.length}.` };
  const per = Math.ceil(cards.length / max), blobs: Blob[] = [];
  for (let i = 0; i < cards.length; i += per) {
    const group = await Promise.all(cards.slice(i, i + per).map((b) => createImageBitmap(b)));
    const c = document.createElement('canvas'); c.width = group.reduce((w, g) => w + g.width + 24, -24); c.height = group[0].height;
    let x = 0; for (const g of group) { c.getContext('2d')!.drawImage(g, x, 0); x += g.width + 24; }
    blobs.push(await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/jpeg', 0.9)));
  }
  return { blobs, guide: `Cada arquivo anexado traz até ${per} imagens lado a lado. Conte da esquerda para a direita, arquivo por arquivo, da imagem 1 à imagem ${cards.length}.` };
}

const MESSAGES: Record<string, string> = {
  not_granted: 'O jogo não recebeu permissão para usar o Claude. Para permitir, recarregue a página e aceite o pedido.',
  sampling_disabled: 'O Claude não está disponível para esta conta.',
  rate_limited: 'O limite de uso do Claude foi atingido. Espere um pouco e tente de novo.',
  session_expired: 'Entre de novo na sua conta do Claude para continuar.',
};

type Found = NonNullable<Awaited<ReturnType<typeof findClaude>>>;

async function askJson<T>(claude: Found, prompt: string, images: Blob[], signal: AbortSignal): Promise<Partial<Record<keyof T, unknown>> | null> {
  signal.throwIfAborted();
  try {
    return (await claude.sample.json(prompt, { images, signal, cache: false })) as never;
  } catch (e) {
    const code = String((e as { code?: unknown } | null)?.code);
    throw new AiError(code, MESSAGES[code] ?? 'O Claude não conseguiu responder agora.');
  }
}

export async function choiceFromClaude(claude: Found, req: ChoiceRequest, signal: AbortSignal): Promise<string> {
  const { blobs, guide } = await pictures(req.cards, claude.maxImages);
  const d = await askJson<{ imagem: number }>(claude, `${buildChoice(req)}\n\n${guide}\n\nResponda só com um objeto JSON com o número da imagem escolhida, neste formato:\n{"imagem": 1}`, blobs, signal);
  const card = req.cards[Number(d?.imagem) - 1];
  if (!card) throw new AiError('ai_error', 'O jogador IA não conseguiu se decidir desta vez.');
  return card;
}

export async function clueFromClaude(claude: Found, req: ClueRequest, signal: AbortSignal): Promise<ClueReply> {
  const style = chooseStyle(req), { blobs, guide } = await pictures(req.hand, claude.maxImages);
  const d = await askJson<{ imagem: number; leitura: string; pista: string }>(claude, `${SYSTEM}\n\n${guide}\n\n${buildPrompt(req, style)}\n\nResponda só com um objeto JSON neste formato:\n{"imagem": 1, "leitura": "o que você viu na imagem e por que a pista combina, em até duas frases; os jogadores leem depois da revelação", "pista": "a pista"}`, blobs, signal);
  const card = req.hand[Number(d?.imagem) - 1], clue = typeof d?.pista === 'string' ? checkClue(d.pista, req.recentClues) : null;
  if (!card || !clue) throw new AiError('ai_error', 'A pista que veio não servia para o jogo.');
  return { card, clue, style, reading: typeof d?.leitura === 'string' ? d.leitura.trim().slice(0, 600) : '' };
}
