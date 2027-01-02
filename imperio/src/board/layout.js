// Geometria do tabuleiro. Unidades: 1 = largura de uma casa; origem no canto superior esquerdo.
// A casa 0 fica no canto inferior esquerdo e o percurso segue em sentido horário.
export const CORNER = 1.6;
export const SIZE = CORNER * 2 + 9;
export const BAND = 0.3;

export function tileRect(i) {
  const far = SIZE - CORNER;
  if (i === 0) return { x: 0, y: far, w: CORNER, h: CORNER, side: 'corner' };
  if (i === 10) return { x: 0, y: 0, w: CORNER, h: CORNER, side: 'corner' };
  if (i === 20) return { x: far, y: 0, w: CORNER, h: CORNER, side: 'corner' };
  if (i === 30) return { x: far, y: far, w: CORNER, h: CORNER, side: 'corner' };
  if (i < 10) return { x: 0, y: far - i, w: CORNER, h: 1, side: 'left' };
  if (i < 20) return { x: CORNER + i - 11, y: 0, w: 1, h: CORNER, side: 'top' };
  if (i < 30) return { x: far, y: CORNER + i - 21, w: CORNER, h: 1, side: 'right' };
  return { x: far - (i - 30), y: far, w: 1, h: CORNER, side: 'bottom' };
}

export function tileAt(x, y) {
  for (let i = 0; i < 40; i++) {
    const r = tileRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return null;
}

/** Ponto na casa: `along` (0–1) ao longo da borda e `depth` (0–1) da borda externa para dentro. */
export function pointOn(i, along, depth) {
  const r = tileRect(i);
  switch (r.side) {
    case 'left': return [r.x + depth * r.w, r.y + along * r.h];
    case 'right': return [r.x + (1 - depth) * r.w, r.y + along * r.h];
    case 'top': return [r.x + along * r.w, r.y + depth * r.h];
    case 'bottom': return [r.x + along * r.w, r.y + (1 - depth) * r.h];
    default: return [r.x + along * r.w, r.y + depth * r.h];
  }
}

/** Posição de um peão, separando quem divide a mesma casa. */
export function pawnSpot(i, slot, count, jailed) {
  if (jailed) return [0.95 + (slot % 3) * 0.24, 0.95 + Math.floor(slot / 3) * 0.3];
  if (i === 10) return [0.25 + (slot % 3) * 0.45, 0.28];
  if (count === 1) return pointOn(i, 0.5, 0.42);
  const cols = count <= 2 ? 1 : 2;
  const rows = Math.ceil(count / cols);
  const along = cols === 1 ? 0.5 : 0.28 + (slot % 2) * 0.44;
  const depth = rows === 1 ? 0.42 : 0.18 + (Math.floor(slot / cols) / (rows - 1)) * 0.46;
  return pointOn(i, along, depth);
}
