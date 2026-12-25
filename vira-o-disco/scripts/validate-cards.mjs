/**
 * Valida data/cards.json.
 *   npm run cards:validate          estrutura, duplicatas, links e leitura de cada QR Code
 *   npm run cards:validate:online   também consulta o oEmbed oficial do Spotify, faixa por faixa
 */
import jsQRmod from 'jsqr';
import QRCode from 'qrcode';
import { GENRES, checkCards, loadCards, normalize } from './lib.mjs';

const jsQR = jsQRmod.default ?? jsQRmod;
const cards = loadCards();
const bad = checkCards(cards);

// Desenha o QR em memória e lê de volta com o mesmo leitor usado no jogo.
for (const c of cards) {
  const { modules: m } = QRCode.create(c.spotifyUrl, { errorCorrectionLevel: 'M' });
  const k = 4, pad = 16, w = m.size * k + pad * 2;
  const px = new Uint8ClampedArray(w * w * 4).fill(255);
  for (let y = 0; y < m.size * k; y++) for (let x = 0; x < m.size * k; x++) {
    if (m.get(Math.floor(y / k), Math.floor(x / k))) px.fill(0, ((y + pad) * w + x + pad) * 4, ((y + pad) * w + x + pad) * 4 + 3);
  }
  if (jsQR(px, w, w)?.data !== c.spotifyUrl) bad.push(`${c.id}: o QR Code não foi lido corretamente.`);
}

if (process.argv.includes('--online')) {
  let done = 0, warn = 0;
  const check = async (c) => {
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(c.spotifyUrl)}`, { signal: AbortSignal.timeout(15000) });
        if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
        if (!r.ok) { bad.push(`${c.id} ${c.title}: link quebrado (HTTP ${r.status}).`); break; }
        const { title } = await r.json();
        const a = normalize(title), b = normalize(c.title);
        if (!a.includes(b) && !b.includes(a)) { warn++; console.warn(`! ${c.id}: esperado "${c.title}", o Spotify diz "${title}"`); }
        break;
      } catch (e) {
        if (i >= 4) { bad.push(`${c.id} ${c.title}: sem resposta (${e.message}).`); break; }
        await new Promise((ok) => setTimeout(ok, 1000 * 2 ** i));
      }
    }
    if (++done % 100 === 0) console.log(`${done}/${cards.length} links consultados`);
  };
  const queue = [...cards];
  await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await check(queue.shift()); }));
  console.log(`Links conferidos no Spotify: ${cards.length} (${warn} títulos para revisar)`);
}

const count = (f) => cards.reduce((m, c) => ({ ...m, [f(c)]: (m[f(c)] ?? 0) + 1 }), {});
console.log(`Cartas: ${cards.length}`);
console.log('Décadas:', count((c) => Math.floor(c.year / 10) * 10));
const g = count((c) => c.genre);
console.log('Gêneros:', Object.fromEntries(GENRES.map((k) => [k, g[k] ?? 0])));
if (bad.length) { console.error(`\n${bad.length} problema(s):\n${bad.join('\n')}`); process.exit(1); }
console.log('Tudo certo.');
