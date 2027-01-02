// Trilha de 30 casas: posições no espaço 600 x 720 do tabuleiro (x, y). Índice 0 = partida.
// Cinco linhas em zigue-zague, três casas por página em cada linha.
import { writeFileSync } from 'node:fs';
const cols = [64, 144, 224, 376, 456, 536], rows = [634, 507, 380, 253, 126];
export const TRACK_POINTS = [[18, 690]];
rows.forEach((y, j) => cols.forEach((_, i) => {
  const k = j % 2 ? 5 - i : i;
  TRACK_POINTS.push([cols[k], Math.round(y + Math.sin(i * 1.9 + j * 1.3) * 17)]);
}));
if (process.argv[1]?.endsWith('track.mjs')) writeFileSync(new URL('../src/client/lib/track.json', import.meta.url), JSON.stringify(TRACK_POINTS) + '\n');
