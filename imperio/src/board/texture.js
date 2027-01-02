// Desenha o tampo do tabuleiro em um canvas (usado como textura 3D e na versão plana).
import * as lucide from 'lucide';
import { BOARD, GROUPS } from '../engine/board.js';
import { tileRect, SIZE, CORNER, BAND } from './layout.js';

const INK = '#14213d';
const DISPLAY = 'Bungee';
const BODY = '"Figtree Variable", sans-serif';

export function drawIcon(ctx, name, x, y, size, color, width = 2) {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  Object.assign(ctx, { strokeStyle: color, lineWidth: width, lineCap: 'round', lineJoin: 'round' });
  for (const [tag, a] of lucide[name]) {
    const n = (k) => Number(a[k] || 0);
    const path = new Path2D(tag === 'path' ? a.d : undefined);
    if (tag === 'circle') path.arc(n('cx'), n('cy'), n('r'), 0, Math.PI * 2);
    if (tag === 'ellipse') path.ellipse(n('cx'), n('cy'), n('rx'), n('ry'), 0, 0, Math.PI * 2);
    if (tag === 'rect') path.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx') || n('ry'));
    if (tag === 'line') { path.moveTo(n('x1'), n('y1')); path.lineTo(n('x2'), n('y2')); }
    if (tag === 'polyline' || tag === 'polygon') {
      a.points.trim().split(/[\s,]+/).map(Number).forEach((v, i, all) => { if (i % 2) path[i === 1 ? 'moveTo' : 'lineTo'](all[i - 1], v); });
      if (tag === 'polygon') path.closePath();
    }
    ctx.stroke(path);
  }
  ctx.restore();
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last && ctx.measureText(`${last} ${word}`).width <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
/** Texto centralizado que diminui até caber. */
function fitText(ctx, text, cx, cy, maxWidth, size, { weight = 700, family = BODY, color = INK, maxLines = 3 } = {}) {
  let lines;
  for (; size > 0.06; size *= 0.94) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) break;
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * size * 1.08));
}

function drawTile(ctx, space) {
  const r = tileRect(space.index);
  const group = GROUPS[space.group];
  const color = group?.color || space.color;
  const tint = (alpha) => color + Math.round(alpha * 255).toString(16).padStart(2, '0');
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.beginPath(); ctx.rect(0, 0, r.w, r.h); ctx.clip();
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, r.w, r.h);

  if (r.side === 'corner') {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, r.w, r.h);
    if (space.type === 'prisao') {
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, r.w, 0.56); ctx.fillRect(0, 0, 0.56, r.h);
      fitText(ctx, 'Só visitando', 0.85, 0.47, 1.3, 0.15, { maxLines: 1 });
      ctx.fillStyle = '#f2711c'; ctx.fillRect(0.66, 0.66, 0.84, 0.84);
      ctx.fillStyle = INK;
      for (let k = 0; k < 5; k++) ctx.fillRect(0.72 + k * 0.165, 0.66, 0.045, 0.84);
      ctx.fillRect(0.66, 1.16, 0.84, 0.26);
      fitText(ctx, 'PRISÃO', 1.08, 1.3, 0.76, 0.17, { weight: 400, family: DISPLAY, color: '#fff' });
    } else {
      drawIcon(ctx, space.icon, 0.8, 0.52, 0.66, '#fff', 2.2);
      fitText(ctx, space.name.toUpperCase(), 0.8, 1.1, 1.4, 0.24, { weight: 400, family: DISPLAY, color: '#fff', maxLines: 2 });
      if (space.index === 0) fitText(ctx, 'Receba R$ 2.000', 0.8, 1.38, 1.4, 0.15, { color: '#fff' });
    }
    ctx.restore();
    return;
  }

  const wide = r.w > r.h;
  let x0 = 0; let y0 = 0; let w = r.w; let h = r.h;
  if (group) {
    ctx.fillStyle = color;
    if (r.side === 'left') { ctx.fillRect(r.w - BAND, 0, BAND, 1); w -= BAND; }
    if (r.side === 'right') { ctx.fillRect(0, 0, BAND, 1); x0 = BAND; w -= BAND; }
    if (r.side === 'top') { ctx.fillRect(0, r.h - BAND, 1, BAND); h -= BAND; }
    if (r.side === 'bottom') { ctx.fillRect(0, 0, 1, BAND); y0 = BAND; h -= BAND; }
  } else {
    ctx.fillStyle = tint(0.2);
    ctx.fillRect(0, 0, r.w, r.h);
  }
  const cx = x0 + w / 2;
  const icon = group?.icon || space.icon;
  const label = space.price ? `R$ ${space.price.toLocaleString('pt-BR')}` : space.amount ? `Pague R$ ${space.amount.toLocaleString('pt-BR')}` : null;
  if (wide) {
    fitText(ctx, space.name, cx, y0 + 0.24, w - 0.14, 0.175, { maxLines: 2 });
    drawIcon(ctx, icon, cx, y0 + (label ? 0.57 : 0.66), label ? 0.3 : 0.44, color, 2.2);
    if (label) fitText(ctx, label, cx, y0 + 0.86, w - 0.14, 0.155, { weight: 800, maxLines: 1 });
  } else {
    fitText(ctx, space.name, cx, y0 + (r.side === 'top' ? 0.34 : 0.25), w - 0.1, 0.165, { maxLines: 3 });
    drawIcon(ctx, icon, cx, y0 + (r.side === 'top' ? 0.82 : 0.7), label ? 0.38 : 0.5, color, 2.2);
    if (label) fitText(ctx, label, cx, y0 + h - (r.side === 'bottom' ? 0.28 : 0.14), w - 0.1, 0.155, { weight: 800, maxLines: 1 });
  }
  ctx.restore();
}

function drawCenter(ctx) {
  const a = CORNER; const n = SIZE - CORNER * 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(a, a, n, n); ctx.clip();
  ctx.translate(a, a);
  ctx.fillStyle = '#7ccf6a'; ctx.fillRect(0, 0, n, n);
  // gramados em faixas
  ctx.fillStyle = '#8ad978';
  for (let k = 0; k < 9; k += 2) ctx.fillRect(k, 0, 1, n);
  // baía e areia
  const shore = (off) => { ctx.beginPath(); ctx.moveTo(n, 4.6 - off); ctx.bezierCurveTo(7.4 - off, 4.9 - off, 8.2 - off, 6.6, 6.7 - off, 7.3); ctx.bezierCurveTo(5.9 - off, 7.7, 6 - off, 8.5, 5.6 - off, n); ctx.lineTo(n, n); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = '#ffe3a3'; shore(0.32);
  ctx.fillStyle = '#28b6d8'; shore(0);
  ctx.strokeStyle = '#8fe3f2'; ctx.lineWidth = 0.05; ctx.lineCap = 'round';
  for (const [x, y] of [[8, 5.9], [7.5, 7.7], [8.3, 7.1], [6.7, 8.5], [8, 8.5]]) { ctx.beginPath(); ctx.arc(x - 0.13, y, 0.13, Math.PI, 0); ctx.arc(x + 0.13, y, 0.13, Math.PI, 0, true); ctx.stroke(); }
  // avenida em anel
  const road = (width, style, dash = []) => { ctx.setLineDash(dash); ctx.lineWidth = width; ctx.strokeStyle = style; ctx.beginPath(); ctx.roundRect(0.55, 0.55, n - 1.1, n - 1.1, 1); ctx.stroke(); };
  road(0.5, '#fff6df'); road(0.4, '#4b5a78'); road(0.035, '#ffd84d', [0.2, 0.18]);
  ctx.setLineDash([]);
  // praça dos dados
  ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.roundRect(2, 4.75, 5, 2.9, 0.5); ctx.fill();
  ctx.fillStyle = '#ff4d3d'; ctx.beginPath(); ctx.roundRect(2.14, 4.89, 4.72, 2.62, 0.4); ctx.fill();
  ctx.strokeStyle = '#ff8a75'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.roundRect(2.34, 5.09, 4.32, 2.22, 0.3); ctx.stroke();
  // letreiro
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = `400 1.28px ${DISPLAY}`;
  for (const [dy, style, lw] of [[0.1, INK, 0.3], [0, INK, 0.3], [0, '#fff', 0.14]]) { ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.strokeText('IMPÉRIO', n / 2, 3.55 + dy); }
  ctx.fillStyle = '#ffb800'; ctx.fillText('IMPÉRIO', n / 2, 3.55);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(n / 2 - 1.95, 4.2, 3.9, 0.4, 0.2); ctx.fill();
  fitText(ctx, 'O Jogo dos Milionários', n / 2, 4.41, 3.6, 0.27, { color: '#fff', weight: 800, maxLines: 1 });
  ctx.restore();
}

export async function drawBoard(pixels) {
  await Promise.all([document.fonts.load('400 40px Bungee', 'IMPÉRIO'), document.fonts.load('700 40px "Figtree Variable"', 'Ação')]).catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  // Fontes menores que 1px são ignoradas por alguns navegadores; a escala compensa.
  ctx.scale(pixels / SIZE, pixels / SIZE);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, SIZE, SIZE);
  drawCenter(ctx);
  BOARD.forEach((space) => drawTile(ctx, space));
  ctx.strokeStyle = INK; ctx.lineWidth = 0.03;
  for (let i = 0; i < 40; i++) { const r = tileRect(i); ctx.strokeRect(r.x, r.y, r.w, r.h); }
  return canvas;
}
