/**
 * Grava data/cards.json no D1 (upsert: pode rodar quantas vezes quiser).
 *   node scripts/seed.mjs --local | --remote [--config arquivo.toml] [--persist-to dir] | --sql-only
 * Cartas que saíram do JSON são desativadas, não apagadas, para manter o histórico.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DB_NAME, ROOT, checkCards, loadCards, wrangler } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? [n, args[args.indexOf(n) + 1]] : []);
const cards = loadCards();
const bad = checkCards(cards);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }

const q = (v) => (typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`);
const cols = 'id, number, title, artist, year, genre, spotify_url, spotify_uri';
const sql = [
  // Libera número e links antes do upsert, para permitir trocas entre cartas.
  "UPDATE cards SET active = 0, number = -number - 1000000, spotify_url = 'old:' || id, spotify_uri = 'old:' || id WHERE number > 0;",
];
for (let i = 0; i < cards.length; i += 50) {
  sql.push(`INSERT INTO cards (${cols}) VALUES\n${cards.slice(i, i + 50)
    .map((c) => `(${[c.id, c.number, c.title, c.artist, c.year, c.genre, c.spotifyUrl, c.spotifyUri].map(q).join(', ')})`).join(',\n')}
ON CONFLICT(id) DO UPDATE SET number=excluded.number, title=excluded.title, artist=excluded.artist, year=excluded.year, genre=excluded.genre, spotify_url=excluded.spotify_url, spotify_uri=excluded.spotify_uri, active=1, updated_at=datetime('now');`);
}
writeFileSync(resolve(ROOT, '.seed.sql'), sql.join('\n') + '\n');

if (args.includes('--sql-only')) console.log('SQL gerado em .seed.sql');
else {
  const where = args.includes('--remote') ? '--remote' : '--local';
  wrangler(['d1', 'execute', DB_NAME, where, '--file', '.seed.sql', '--yes', ...opt('--config'), ...opt('--persist-to')]);
  console.log(`${cards.length} cartas gravadas no D1 (${where.slice(2)}).`);
}
