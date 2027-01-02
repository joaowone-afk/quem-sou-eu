// Motor de ilustração do ENTRELINHAS: primitivas SVG, luz, textura e cenários.
// A tela de cada carta mede 600 x 900. Nada aqui usa texto ou números visíveis.
export const W = 600, H = 900;

let seed = 1, defs = [], nid = 0;
export const begin = (n) => { seed = (n * 2654435761) >>> 0 || 1; defs = []; nid = 0; };
export const takeDefs = () => defs.join('');
/** Aleatório determinístico: a mesma carta sempre sai igual. */
export const rnd = (a = 1, b) => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return b === undefined ? v * a : a + v * (b - a);
};
export const pick = (a) => a[Math.floor(rnd(a.length))];
export const n1 = (v) => Math.round(v * 10) / 10;
export const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i, n)).join('');

// ---------- cor ----------
const rgb = (h) => { h = h.slice(1); if (h.length === 3) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const dk = (c, t = 0.3) => mix(c, '#140a2a', t);
export const lt = (c, t = 0.3) => mix(c, '#fff6e0', t);
const stops = (cs) => cs.map((c, i) => `<stop offset="${n1((i / (cs.length - 1)) * 100)}%" stop-color="${c}"/>`).join('');
export const lg = (cs, a = 90) => { const id = 'g' + nid++; defs.push(`<linearGradient id="${id}" gradientTransform="rotate(${a} .5 .5)">${stops(cs)}</linearGradient>`); return `url(#${id})`; };
export const rg = (cs, x = 0.35, y = 0.3, r = 0.8) => { const id = 'g' + nid++; defs.push(`<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}">${stops(cs)}</radialGradient>`); return `url(#${id})`; };
/** Cor com volume: claro em cima, escuro embaixo. */
export const sh = (c, a = 75) => (c[0] === '#' ? lg([lt(c, 0.22), c, dk(c, 0.28)], a) : c);
export const ball = (c) => rg([lt(c, 0.55), c, dk(c, 0.45)]);
export const clip = (shape, content) => { const id = 'k' + nid++; defs.push(`<clipPath id="${id}">${shape}</clipPath>`); return `<g clip-path="url(#${id})">${content}</g>`; };

// ---------- primitivas ----------
export const c = (x, y, r, f, x2 = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${f}" ${x2}/>`;
export const e = (x, y, rx, ry, f, rot = 0, x2 = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${f}" ${rot ? `transform="rotate(${n1(rot)} ${n1(x)} ${n1(y)})"` : ''} ${x2}/>`;
export const p = (d, f, x2 = '') => `<path d="${d}" fill="${f}" ${x2}/>`;
export const l = (d, s, w = 3, x2 = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x2}/>`;
export const r = (x, y, w, h, f, rx = 0, x2 = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${rx}" fill="${f}" ${x2}/>`;
export const op = (o, s) => `<g opacity="${o}">${s}</g>`;
export const mir = (s) => s + `<g transform="scale(-1 1)">${s}</g>`;
/** Posiciona um motivo. flip espelha; rot gira; f troca o filtro de volume. */
export const at = (x, y, s, content, o = {}) =>
  `<g transform="translate(${n1(x)} ${n1(y)})${o.rot ? ` rotate(${n1(o.rot)})` : ''} scale(${o.flip ? -s : s} ${s})" ${o.op ? `opacity="${o.op}"` : ''}><g ${o.f === 'none' ? '' : `filter="url(#${o.f || 'vol'})"`}>${content}</g></g>`;
export const blur = (s, k = 1) => `<g filter="url(#blur${k})">${s}</g>`;
export const shadow = (x, y, rx, ry = rx * 0.18, o = 0.35) => `<g filter="url(#blur1)" opacity="${o}">${e(x, y, rx, ry, '#0d0620')}</g>`;
export const glow = (x, y, rad, col = '#ffe9a8', o = 0.8) => { const id = 'g' + nid++; defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset=".4" stop-color="${col}" stop-opacity="${o * 0.38}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`); return c(x, y, rad, `url(#${id})`); };
export const star = (x, y, rad, f, k = 5, inner = 0.45, rot = -90) => { let d = ''; for (let i = 0; i < k * 2; i++) { const a = ((rot + (i * 180) / k) * Math.PI) / 180, q = i % 2 ? rad * inner : rad; d += (i ? 'L' : 'M') + n1(x + Math.cos(a) * q) + ' ' + n1(y + Math.sin(a) * q); } return p(d + 'Z', f, `stroke="${f}" stroke-width="${n1(rad * 0.12)}" stroke-linejoin="round"`); };
export const spiral = (x, y, R, turns, col, w, x2 = '') => { let d = ''; const N = turns * 22; for (let i = 0; i <= N; i++) { const a = (i / 22) * Math.PI * 2, q = R * (i / N); d += (i ? 'L' : 'M') + n1(x + Math.cos(a) * q) + ' ' + n1(y + Math.sin(a) * q); } return l(d, col, w, x2); };

// ---------- céus e atmosfera ----------
export const sky = (...cs) => {
  let s = r(0, 0, W, H, lg(cs, 90));
  s += `<g filter="url(#brush)" opacity=".5">` + rep(46, () => { const y = rnd(H), col = cs[Math.min(cs.length - 1, Math.floor((y / H) * cs.length))]; return e(rnd(W), y, rnd(60, 210), rnd(5, 20), rnd() < 0.5 ? lt(col, rnd(0.08, 0.28)) : dk(col, rnd(0.08, 0.25)), rnd(-9, 9), 'opacity=".5"'); }) + '</g>';
  return s;
};
export const stars = (n = 70, ymax = 500, col = '#fff3c9') => rep(n, () => { const x = rnd(W), y = rnd(ymax), q = rnd(); return q > 0.93 ? glow(x, y, 16, col, 0.6) + star(x, y, rnd(5, 8), col, 4, 0.25) : c(x, y, rnd(0.7, 2.1), col, `opacity="${n1(rnd(0.4, 1))}"`); });
export const swirls = (col, n = 6, ymax = 420) => `<g filter="url(#land)" opacity=".5">` + rep(n, () => { const x = rnd(W), y = rnd(30, ymax), R = rnd(35, 85); return rep(3, (i) => spiral(x, y, R - i * 5, 2.2, i % 2 ? lt(col, 0.3) : col, 5 - i)); }) + '</g>';
export const aurora = (cols, y = 120) => blur(rep(cols.length, (i) => { const b = y + i * 55; return l(`M-40 ${b + rnd(-40, 40)} C150 ${b - 110} 260 ${b + 130} 400 ${b} S560 ${b - 60} 660 ${b + rnd(-50, 50)}`, cols[i], 42, 'opacity=".55"'); }), 2);
export const rays = (x, y, col, n = 16, o = 0.2, len = 1100) => `<g opacity="${o}">` + rep(n, (i) => { const a = (i / n) * Math.PI * 2, d = Math.PI / n / 1.7; return p(`M${x} ${y}L${n1(x + Math.cos(a - d) * len)} ${n1(y + Math.sin(a - d) * len)}L${n1(x + Math.cos(a + d) * len)} ${n1(y + Math.sin(a + d) * len)}Z`, col); }) + '</g>';
export const cloud = (col = '#fff') => rep(1, () => { const g = lg([lt(col, 0.5), col, dk(col, 0.22)], 90); return p('M-78 0Q-100 -4 -92 -22Q-84 -38 -62 -32Q-58 -62 -26 -60Q-6 -84 22 -66Q46 -72 52 -46Q82 -50 86 -24Q96 -2 70 0Z', g) + l('M-60 -18Q-50 -34 -34 -24M-14 -40Q4 -58 20 -40M38 -24Q52 -38 66 -22', dk(col, 0.16), 3, 'opacity=".55"'); });
export const clouds = (n, y0, y1, col, s0 = 0.5, s1 = 1.3) => rep(n, () => at(rnd(-30, W + 30), rnd(y0, y1), rnd(s0, s1), cloud(col), { flip: rnd() < 0.5, op: n1(rnd(0.7, 1)) }));
export const moon = (x, y, R, col = '#fff0c4', phase = 0) => glow(x, y, R * 2.7, col, 0.55) + `<g filter="url(#vol)">` + (phase ? p(`M${x} ${y - R}A${R} ${R} 0 1 1 ${x} ${y + R}A${n1(R * 0.62)} ${R} 0 1 0 ${x} ${y - R}Z`, rg([lt(col, 0.4), col, dk(col, 0.18)]), `transform="rotate(${phase} ${x} ${y})"`) : c(x, y, R, rg([lt(col, 0.4), col, dk(col, 0.2)])) + rep(7, () => { const a = rnd(6.28), q = rnd(R * 0.7); return e(x + Math.cos(a) * q, y + Math.sin(a) * q, rnd(R * 0.06, R * 0.17), rnd(R * 0.05, R * 0.14), dk(col, 0.16), 0, 'opacity=".6"'); })) + '</g>';
export const fall = (n, kind, cols, y0 = 0, y1 = H) => rep(n, () => { const x = rnd(W), y = rnd(y0, y1), k = pick(cols);
  if (kind === 'rain') return l(`M${n1(x)} ${n1(y)}l-7 26`, k, rnd(1, 2.2), 'opacity=".55"');
  if (kind === 'snow') return c(x, y, rnd(1.5, 5), k, 'opacity=".85"');
  if (kind === 'petal') return p('M0 0Q9 -9 18 0Q9 7 0 0Z', k, `transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(rnd(360))}) scale(${n1(rnd(0.6, 1.2))})"`);
  if (kind === 'bubble') return c(x, y, rnd(3, 13), 'none', `stroke="${k}" stroke-width="1.8" opacity=".7"`) + c(x - 2, y - 3, 1.6, k);
  if (kind === 'fly') return glow(x, y, rnd(9, 20), k, 0.8) + c(x, y, 2.2, '#fffbe0');
  if (kind === 'paper') return r(x, y, rnd(5, 9), rnd(8, 13), k, 1, `transform="rotate(${n1(rnd(360))} ${n1(x)} ${n1(y)})"`);
  return c(x, y, 3, k); });

// ---------- terrenos ----------
const ridge = (y, amp, seg = 6) => { let d = `M-20 ${H + 20}L-20 ${n1(y + rnd(-amp, amp))}`; for (let i = 1; i <= seg; i++) { const x = -20 + (i * 640) / seg; d += `S${n1(x - 320 / seg)} ${n1(y + rnd(-amp, amp))} ${n1(x)} ${n1(y + rnd(-amp, amp) * 0.6)}`; } return d + `L620 ${H + 20}Z`; };
export const layer = (y, col, amp = 24, seg = 5, tuft = 0) => `<g filter="url(#land)">${p(ridge(y, amp, seg), lg([lt(col, 0.14), col, dk(col, 0.35)], 90))}</g>` + (tuft ? rep(tuft, () => { const x = rnd(W), yy = rnd(y + amp, H); return l(`M${n1(x)} ${n1(yy)}q-3 -9 -7 -13m7 13q0 -11 1 -17m-1 17q4 -8 8 -12`, rnd() < 0.5 ? lt(col, 0.25) : dk(col, 0.3), 2, 'opacity=".7"'); }) : '');
export const hills = (y, cols, amp = 30, tuft = 40) => cols.map((k, i) => layer(y + i * ((H - y) / cols.length) * 0.8, k, amp, 4 + (i % 2), i === cols.length - 1 ? tuft : Math.round(tuft / 3))).join('');
export const peaks = (y, col, n = 5, hh = 200, snow = '#fff') => `<g filter="url(#land)">` + rep(n, (i) => { const x = ((i + 0.5) * W) / n + rnd(-30, 30), h = hh * rnd(0.6, 1.1), w = (W / n) * rnd(0.9, 1.35); return p(`M${n1(x - w)} ${y}L${n1(x)} ${n1(y - h)}L${n1(x + w)} ${y}Z`, lg([lt(col, 0.2), col], 90)) + p(`M${n1(x)} ${n1(y - h)}L${n1(x + w)} ${y}L${n1(x + w * 0.1)} ${y}L${n1(x - w * 0.08)} ${n1(y - h * 0.45)}Z`, dk(col, 0.25), 'opacity=".55"') + (snow ? p(`M${n1(x)} ${n1(y - h)}L${n1(x + w * 0.27)} ${n1(y - h * 0.73)}L${n1(x + w * 0.1)} ${n1(y - h * 0.8)}L${n1(x)} ${n1(y - h * 0.68)}L${n1(x - w * 0.12)} ${n1(y - h * 0.8)}L${n1(x - w * 0.25)} ${n1(y - h * 0.75)}Z`, snow) : ''); }) + '</g>';
export const sea = (y, col, n = 9, foam = '#e9fbff') => r(0, y, W, H - y, lg([lt(col, 0.25), col, dk(col, 0.5)], 90)) + rep(n, (i) => { const yy = y + 8 + ((H - y) * (i / n) ** 1.25), a = 5 + i * 1.8, w = 46 + i * 12; let d = `M${-60 + (i % 2) * 20} ${n1(yy)}`; for (let x = -60; x < 680; x += w) d += `q${w / 2} ${-a * 1.6} ${w} 0`; return `<g filter="url(#land)">${p(d + `V${H + 10}H-60Z`, mix(lt(col, 0.18), dk(col, 0.42), i / n), 'opacity=".62"')}${l(d, foam, 1.2 + i * 0.22, 'opacity=".5"')}</g>`; });
export const under = (top, bot, floor = '#d9b779') => sky(top, mix(top, bot, 0.5), bot) + `<g filter="url(#blur2)" opacity=".28">` + rep(6, (i) => p(`M${i * 120 - 40} -20L${i * 120 + 20} -20L${i * 150 - 120} 760L${i * 150 - 220} 760Z`, '#d9fff6')) + '</g>' + fall(26, 'bubble', ['#d6fff7', '#a8f0ec']) + layer(800, floor, 22, 5) + rep(9, () => { const x = rnd(W), h = rnd(70, 190), k = pick(['#2f8f6b', '#1d6f74', '#c8506a', '#7a4fa0']); return `<g filter="url(#vol)">${l(`M${n1(x)} 870q-26 ${n1(-h / 3)} 0 ${n1(-h / 2)}t0 ${n1(-h / 2)}`, k, rnd(6, 12))}</g>`; });
export const room = (wall, floor, o = {}) => { const y = o.y || 640; let s = r(0, 0, W, y, lg([dk(wall, 0.25), wall, lt(wall, 0.1)], 90));
  const a = lt(wall, 0.12), b = dk(wall, 0.14);
  if (o.pat === 'stripe') s += rep(12, (i) => r(i * 52, 0, 24, y, a, 0, 'opacity=".55"'));
  if (o.pat === 'dot') s += rep(99, (i) => c((i % 9) * 72 + ((i / 9) & 1) * 36, Math.floor(i / 9) * 60 + 20, 6, a, 'opacity=".7"'));
  if (o.pat === 'leaf') s += rep(88, (i) => at((i % 8) * 84 + ((i / 8) & 1) * 42, Math.floor(i / 8) * 62 + 30, 0.8, p('M0 0Q-14 -14 0 -32Q14 -14 0 0M0 0Q-20 -2 -24 -16Q-8 -16 0 0M0 0Q20 -2 24 -16Q8 -16 0 0', rnd() < 0.5 ? a : b), { f: 'none', op: 0.7 }));
  if (o.pat === 'brick') s += rep(120, (i) => r((i % 8) * 84 - ((i / 8) & 1) * 42, Math.floor(i / 8) * 44, 79, 39, rnd() < 0.5 ? a : b, 3, `opacity="${n1(rnd(0.2, 0.7))}"`));
  s += `<g filter="url(#land)">`;
  if (o.check) { s += r(0, y, W, H - y, lg([floor, dk(floor, 0.3)], 90)); const k2 = o.check, N = 7; for (let j = 0; j < 6; j++) { const t0 = (j / 6) ** 1.6, t1 = ((j + 1) / 6) ** 1.6, y0 = y + (H - y) * t0, y1 = y + (H - y) * t1, w0 = 110 + 190 * t0, w1 = 110 + 190 * t1; for (let i = -N; i < N; i++) if ((i + j) & 1) s += p(`M${n1(300 + i * w0 * 0.75)} ${n1(y0)}L${n1(300 + (i + 1) * w0 * 0.75)} ${n1(y0)}L${n1(300 + (i + 1) * w1 * 0.75)} ${n1(y1)}L${n1(300 + i * w1 * 0.75)} ${n1(y1)}Z`, k2, 'opacity=".9"'); } }
  else s += r(0, y, W, H - y, lg([lt(floor, 0.1), dk(floor, 0.35)], 90)) + rep(9, (i) => l(`M${300 + (i - 4) * 60} ${y}L${300 + (i - 4) * 150} ${H}`, dk(floor, 0.35), 2.5, 'opacity=".6"'));
  return s + r(0, y - 16, W, 18, sh(lt(wall, 0.3)), 2) + '</g>'; };
export const city = (y, col, lit = '#ffd777', n = 11, hh = 260) => `<g filter="url(#land)">` + rep(n, (i) => { const w = rnd(46, 82), h = rnd(hh * 0.35, hh), x = (i * 640) / n - 20, k = mix(col, dk(col, 0.4), rnd()); return r(x, y - h, w, h + 400, sh(k)) + (rnd() < 0.5 ? p(`M${n1(x - 4)} ${n1(y - h)}L${n1(x + w / 2)} ${n1(y - h - rnd(24, 60))}L${n1(x + w + 4)} ${n1(y - h)}Z`, dk(k, 0.25)) : r(x + w * 0.3, y - h - 22, 9, 24, dk(k, 0.2))) + rep(Math.floor(h / 30), (j) => rep(3, (q) => rnd() < 0.55 ? r(x + 9 + (q * (w - 18)) / 3, y - h + 14 + j * 28, 9, 13, lit, 1, `opacity="${n1(rnd(0.5, 1))}"`) : '')); }) + '</g>';
export const cloudsea = (y, col, n = 4) => rep(n, (i) => rep(6, (j) => at(j * 125 - 20 + rnd(-30, 30), y + 60 + i * 78, rnd(1.15, 1.7), cloud(mix(col, '#ffffff', i / n / 1.6)), { flip: rnd() < 0.5 })) + r(0, y + 50 + i * 78, W, 90, mix(col, '#ffffff', i / n / 1.6), 0, 'opacity=".55"'));
/** Espalha um motivo pelo cenário, do fundo para a frente. */
export const many = (n, y0, y1, s0, s1, f, o = {}) => rep(n, (i) => { const t = n > 1 ? i / (n - 1) : 0.5; return at(rnd(-10, W + 10), y0 + (y1 - y0) * t, s0 + (s1 - s0) * t, f(i), { flip: rnd() < 0.5, ...o }); });

const FILTERS = `
<filter id="vol" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" result="w"/>
 <feTurbulence type="fractalNoise" baseFrequency=".05 .38" numOctaves="3" seed="9" result="b"/>
 <feColorMatrix in="b" values="0 0 0 0 .1  0 0 0 0 .05  0 0 0 0 .2  0 0 0 .6 -.27" result="bt"/>
 <feComponentTransfer in="w" result="solid"><feFuncA type="linear" slope="4" intercept="-3"/></feComponentTransfer>
 <feComposite in="bt" in2="solid" operator="in" result="tex"/>
 <feGaussianBlur in="solid" stdDeviation="3.2" result="bl"/>
 <feOffset in="bl" dx="-4" dy="-5" result="of"/>
 <feComposite in="solid" in2="of" operator="out" result="ed"/>
 <feColorMatrix in="ed" values="0 0 0 0 .08  0 0 0 0 .03  0 0 0 0 .2  0 0 0 .62 0" result="shade"/>
 <feOffset in="bl" dx="3.5" dy="4.5" result="of2"/>
 <feComposite in="solid" in2="of2" operator="out" result="ed2"/>
 <feColorMatrix in="ed2" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .78  0 0 0 .5 0" result="lite"/>
 <feMerge result="m"><feMergeNode in="w"/><feMergeNode in="tex"/><feMergeNode in="shade"/><feMergeNode in="lite"/></feMerge>
 <feDropShadow in="m" dx="2.5" dy="4" stdDeviation="3" flood-color="#0d0620" flood-opacity=".38"/>
</filter>
<filter id="land" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="3" seed="2" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="9" result="w"/>
 <feTurbulence type="fractalNoise" baseFrequency=".012 .2" numOctaves="4" seed="6" result="b"/>
 <feColorMatrix in="b" values="0 0 0 0 .07  0 0 0 0 .03  0 0 0 0 .18  0 0 0 1 -.45" result="bt"/>
 <feComposite in="bt" in2="w" operator="in" result="tex"/>
 <feColorMatrix in="b" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .8  .7 0 0 0 -.33" result="bl"/>
 <feComposite in="bl" in2="w" operator="in" result="tl"/>
 <feMerge result="m"><feMergeNode in="w"/><feMergeNode in="tex"/><feMergeNode in="tl"/></feMerge>
 <feDropShadow in="m" dx="0" dy="-4" stdDeviation="5" flood-color="#0d0620" flood-opacity=".22"/>
</filter>
<filter id="brush" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012 .09" numOctaves="3" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="34"/></filter>
<filter id="blur1" x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="blur2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 0 0 0 -.3"/></filter>
<radialGradient id="vig" cx=".5" cy=".46" r=".78"><stop offset=".52" stop-color="#12062b" stop-opacity="0"/><stop offset="1" stop-color="#12062b" stop-opacity=".4"/></radialGradient>
<linearGradient id="warm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".34"/><stop offset=".5" stop-color="#ffcf8a" stop-opacity="0"/><stop offset="1" stop-color="#3b1f8f" stop-opacity=".34"/></linearGradient>`;

export const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${FILTERS}${takeDefs()}</defs><g style="filter:saturate(1.16) contrast(1.05)">${body}</g><rect width="600" height="900" fill="url(#warm)" style="mix-blend-mode:soft-light"/><rect width="600" height="900" filter="url(#grain)" opacity=".2" style="mix-blend-mode:overlay"/><rect width="600" height="900" fill="url(#vig)"/></svg>`;
