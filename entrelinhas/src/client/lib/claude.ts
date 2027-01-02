// Narrador IA dentro do claude.ai: a página pede a pista ao Claude pela conta de quem está jogando, sem chave.
import { buildPrompt, checkClue, chooseStyle, SYSTEM, type ClueReply, type ClueRequest } from '../../engine/prompt';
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

/** As seis ilustrações originais. Se couberem menos imagens por pedido, junta algumas lado a lado. */
async function pictures(hand: string[], max: number): Promise<{ blobs: Blob[]; guide: string }> {
  const cards = await Promise.all(hand.map(async (id) => { const r = await fetch(cardSrc(id)); if (!r.ok) throw new AiError('ai_error', 'Não foi possível abrir as imagens das cartas.'); return r.blob(); }));
  if (max >= cards.length) return { blobs: cards.map((b) => new Blob([b], { type: 'image/webp' })), guide: 'As seis imagens anexadas estão em ordem, da imagem 1 à imagem 6.' };
  const per = Math.ceil(cards.length / max), blobs: Blob[] = [];
  for (let i = 0; i < cards.length; i += per) {
    const group = await Promise.all(cards.slice(i, i + per).map((b) => createImageBitmap(b)));
    const c = document.createElement('canvas'); c.width = group.reduce((w, g) => w + g.width + 24, -24); c.height = group[0].height;
    let x = 0; for (const g of group) { c.getContext('2d')!.drawImage(g, x, 0); x += g.width + 24; }
    blobs.push(await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/jpeg', 0.9)));
  }
  return { blobs, guide: `Cada arquivo anexado traz ${per} imagens lado a lado. Conte da esquerda para a direita, arquivo por arquivo, da imagem 1 à imagem 6.` };
}

const MESSAGES: Record<string, string> = {
  not_granted: 'O jogo não recebeu permissão para usar o Claude. Para permitir, recarregue a página e aceite o pedido.',
  sampling_disabled: 'O Claude não está disponível para esta conta.',
  rate_limited: 'O limite de uso do Claude foi atingido. Espere um pouco e tente de novo.',
  session_expired: 'Entre de novo na sua conta do Claude para continuar.',
};

export async function clueFromClaude(claude: NonNullable<Awaited<ReturnType<typeof findClaude>>>, req: ClueRequest, signal: AbortSignal): Promise<ClueReply> {
  const style = chooseStyle(req), { blobs, guide } = await pictures(req.hand, claude.maxImages);
  signal.throwIfAborted();
  let d: { imagem?: unknown; leitura?: unknown; pista?: unknown } | null;
  try {
    d = (await claude.sample.json(`${SYSTEM}\n\n${guide}\n\n${buildPrompt(req, style)}\n\nResponda só com um objeto JSON neste formato:\n{"imagem": 1, "leitura": "o que você viu na imagem e por que a pista combina, em até duas frases; os jogadores leem depois da revelação", "pista": "a pista"}`, { images: blobs, signal, cache: false })) as typeof d;
  } catch (e) {
    const code = String((e as { code?: unknown } | null)?.code);
    throw new AiError(code, MESSAGES[code] ?? 'O Claude não conseguiu criar a pista agora.');
  }
  const card = req.hand[Number(d?.imagem) - 1], clue = typeof d?.pista === 'string' ? checkClue(d.pista, req.recentClues) : null;
  if (!card || !clue) throw new AiError('ai_error', 'A pista que veio não servia para o jogo.');
  return { card, clue, style, reading: typeof d?.leitura === 'string' ? d.leitura.trim().slice(0, 600) : '' };
}
