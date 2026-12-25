import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DB_NAME = 'vira-o-disco';
export const GENRES = [
  'Pop internacional', 'Rock internacional', 'Hip-hop e rap', 'Música eletrônica', 'Disco e dance',
  'Pop brasileiro', 'Rock brasileiro', 'MPB', 'Sertanejo', 'Funk brasileiro', 'Pagode', 'Axé', 'Reggae',
  'Clássicos internacionais',
];
export const loadCards = () => JSON.parse(readFileSync(resolve(ROOT, 'data/cards.json'), 'utf8'));

export function wrangler(args, { capture = false } = {}) {
  const r = spawnSync('npx', ['wrangler', ...args], { cwd: ROOT, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit' });
  if (r.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(' ')} falhou`);
  return r.stdout ?? '';
}

export const normalize = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[([].*?[)\]]/g, ' ').replace(/ - .*$/, ' ').replace(/['’`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Confere estrutura, duplicatas, faixa de anos e links. Devolve a lista de problemas. */
export function checkCards(cards) {
  const bad = [];
  const seen = { id: new Map(), number: new Map(), spotifyUrl: new Map(), song: new Map() };
  const year = new Date().getFullYear();
  if (cards.length < 400) bad.push(`O baralho tem ${cards.length} cartas; o mínimo é 400.`);
  for (const c of cards) {
    const tag = `${c.id ?? '?'} (${c.title ?? '?'})`;
    for (const k of ['id', 'title', 'artist', 'genre', 'spotifyUrl', 'spotifyUri']) {
      if (typeof c[k] !== 'string' || !c[k].trim()) bad.push(`${tag}: campo ${k} vazio.`);
    }
    if (!Number.isInteger(c.number) || c.number < 1) bad.push(`${tag}: número inválido.`);
    if (!Number.isInteger(c.year) || c.year < 1900 || c.year > year) bad.push(`${tag}: ano inválido.`);
    if (!GENRES.includes(c.genre)) bad.push(`${tag}: gênero desconhecido "${c.genre}".`);
    const id = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})$/.exec(c.spotifyUrl ?? '')?.[1];
    if (!id) bad.push(`${tag}: spotifyUrl fora do formato oficial.`);
    if (id && c.spotifyUri !== `spotify:track:${id}`) bad.push(`${tag}: spotifyUri não corresponde ao link.`);
    const keys = { id: c.id, number: c.number, spotifyUrl: c.spotifyUrl, song: `${normalize(c.title ?? '')}|${normalize(c.artist ?? '')}` };
    for (const [k, v] of Object.entries(keys)) {
      if (seen[k].has(v)) bad.push(`${tag}: ${k} repetido (${seen[k].get(v)}).`);
      seen[k].set(v, tag);
    }
  }
  return bad;
}
