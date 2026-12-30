// Desenhos em SVG: equipes, categorias, casas especiais, peões e o mímico.
const LOOKS = [
  { name: 'Raio',     color: '#ff3d8b', on: '#fff',    art: '<path d="M13.500 1.500 4 14h6l-1.500 8.500L19 9.500h-6.500z"/>' },
  { name: 'Estrela',  color: '#00aebb', on: '#fff',    art: '<path d="m12 1.500 3.100 6.800 7.400.8-5.500 5 1.500 7.300L12 17.700l-6.500 3.700L7 14.100l-5.500-5 7.400-.8z"/>' },
  { name: 'Coroa',    color: '#17141f', on: '#fff',    art: '<path d="M2.500 6.500 7.500 11 12 3.500l4.500 7.500 5-4.500L19.500 20h-15z"/>' },
  { name: 'Foguete',  color: '#ff7a00', on: '#fff',    art: '<path fill-rule="evenodd" d="M12 1c4 3.200 5 7 5 10.500l3.500 4V20l-5.500-2.500H9L3.500 20v-4.500l3.500-4C7 8 8 4.200 12 1zm0 6.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9.500 19h5L12 23.500z"/>' },
  { name: 'Coração',  color: '#ffffff', on: '#df2f2a', art: '<path d="M12 21.500C5 16 1.500 12.500 1.500 8A5.500 5.500 0 0 1 12 6a5.500 5.500 0 0 1 10.500 2c0 4.500-3.500 8-10.500 13.500z"/>' },
  { name: 'Lua',      color: '#24409c', on: '#fff',    art: '<path d="M21 14.500A9.500 9.500 0 1 1 10.500 2.500a8 8 0 0 0 10.500 12z"/>' },
  { name: 'Diamante', color: '#a9d61c', on: '#17141f', art: '<path d="M6.500 3.500h11L23 9.500 12 22 1 9.500z"/>' },
  { name: 'Sino',     color: '#8a4a22', on: '#fff',    art: '<path d="M12 1.500a6.500 6.500 0 0 1 6.500 6.500v6l2.500 3.500H3L5.500 14V8A6.500 6.500 0 0 1 12 1.500zM9 19h6a3 3 0 0 1-6 0z"/>' }
];
const CAT = {
  pessoas: { name: 'Pessoas e Personagens', c: '#ffb800', s: '#c48a00', on: '#17141f', art: '<circle cx="12" cy="7.500" r="5"/><path d="M2.500 22c0-5.500 4.200-8 9.500-8s9.500 2.500 9.500 8z"/>' },
  animais: { name: 'Animais', c: '#12853c', s: '#0a5c28', on: '#fff', art: '<path d="M12 11.500c3.200 0 6.500 4 6.500 6.800 0 2.200-1.700 3.200-3.300 3.200-1.300 0-1.900-.6-3.200-.6s-1.900.6-3.200.6c-1.600 0-3.300-1-3.300-3.200 0-2.800 3.300-6.800 6.500-6.800z"/><ellipse cx="3.800" cy="11.500" rx="2.200" ry="3"/><ellipse cx="20.200" cy="11.500" rx="2.200" ry="3"/><ellipse cx="8.500" cy="5.500" rx="2.300" ry="3.300"/><ellipse cx="15.500" cy="5.500" rx="2.300" ry="3.300"/>' },
  objetos: { name: 'Objetos e Coisas', c: '#1769d6', s: '#0d469a', on: '#fff', art: '<path d="M12 1.500a7.500 7.500 0 0 1 4.300 13.600V17H7.700v-1.900A7.500 7.500 0 0 1 12 1.500zM8 18.500h8v1.300a2.700 2.700 0 0 1-2.700 2.700h-2.600A2.700 2.700 0 0 1 8 19.800z"/>' },
  acoes:   { name: 'Ações e Expressões', c: '#df2f2a', s: '#9d1a17', on: '#fff', art: '<circle cx="15.500" cy="3.700" r="2.700"/><path d="M4.500 9.500 9 7l4.500 1.500L11 14l4 3v5.500M11 14l-2.500 4H3M13.500 8.500 16 12h4.500" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' },
  filmes:  { name: 'Filmes, Séries e Cultura Pop', c: '#7a35bd', s: '#532087', on: '#fff', art: '<path d="M2.500 10.500h19V20a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2zM2 6.500l3.500-1 2 3.300L3 9.900zM8 4.900l3.700-1 2 3.200-3.600 1zM14.200 3.200l3.700-1 2 3.200-3.600 1zM20 1.700l1-.2.800 3.300-.200.100z"/>' }
};
const SPART = {
  bonus:    { c: '#ffc72c', art: '<path d="M4 4l8 8-8 8M12 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' },
  desafio:  { c: '#ff6a5e', art: '<path d="M12.500 1c1 4 6.500 6 6.500 13a7 7 0 0 1-14 0c0-3 1.500-4.500 2.500-6 .5 2 1.200 2.700 2.200 3C9.500 7 10 4 12.500 1z"/>' },
  retorno:  { c: '#ff9ec4', art: '<path d="M8 3 3 8l5 5M4 8h10a6 6 0 0 1 0 12H7" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>' },
  turbo:    { c: '#6fe3ff', art: '<path d="M13.500 1.500 4 14h6l-1.500 8.500L19 9.500h-6.500z"/>' },
  troca:    { c: '#c8f04a', art: '<path d="M3 8h16M15 3.500 19.500 8 15 12.500M21 16.500H5M9 12 4.500 16.500 9 21" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' },
  surpresa: { c: '#ffffff', art: '<path d="M7 8a5 5 0 1 1 7.500 4.300c-1.600 1-2.500 1.700-2.500 3.700" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="21" r="2.300"/>' }
};
const glyph = (art, x, y, s, color) => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 24 24" color="${color}" fill="currentColor">${art}</svg>`;
const iconSvg = art => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${art}</svg>`;
const badge = (look, size) => { const L = LOOKS[look]; return `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.500" fill="${L.color}" stroke="#17141f" stroke-width="3"/>${glyph(L.art, 10, 10, 20, L.on)}</svg>`; };

// Peão com a base em (0,0) e cerca de 44 de altura.
const pawnArt = look => { const L = LOOKS[look]; return `
  <ellipse cx="2" cy="1" rx="15" ry="4.500" fill="#0006"/>
  <g stroke-linejoin="round"><path id="" d="M-13 0c0-9 7-9 7-17h12c0 8 7 8 7 17z" fill="${L.color}" stroke="#17141f" stroke-width="7"/><circle cy="-28" r="14.500" fill="${L.color}" stroke="#17141f" stroke-width="7"/>
  <path d="M-13 0c0-9 7-9 7-17h12c0 8 7 8 7 17z" fill="${L.color}" stroke="#fff" stroke-width="3.500"/><path d="M3-17h3c0 8 7 8 7 17H7C7-8 3-9 3-17z" fill="#0003"/>
  <circle cy="-28" r="14.500" fill="${L.color}" stroke="#fff" stroke-width="3.500"/></g>${glyph(L.art, -9.500, -37.500, 19, L.on)}`.replace(' id=""', ''); };

const catTile = c => `<svg viewBox="0 0 44 44" aria-hidden="true"><rect y="3" width="44" height="41" rx="11" fill="${CAT[c].s}"/><rect width="44" height="40" rx="11" fill="${CAT[c].c}"/>${glyph(CAT[c].art, 10, 8, 24, CAT[c].on)}</svg>`;
const spTile = s => `<svg viewBox="0 0 44 44" aria-hidden="true"><rect width="44" height="44" rx="11" fill="#17141f"/><rect x="2.500" y="2.500" width="39" height="39" rx="9" fill="none" stroke="${SPART[s].c}" stroke-width="3"/>${glyph(SPART[s].art, 11, 11, 22, SPART[s].c)}</svg>`;

const cardBack = `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  ${['pessoas', 'animais', 'objetos', 'acoes', 'filmes'].map((c, i) => `<path d="M100 140 ${[[-60, -60, 100, -120], [100, -120, 320, 20], [320, 20, 260, 340], [260, 340, 0, 400], [0, 400, -60, -60]][i].join(' ')}z" fill="${CAT[c].c}"/>`).join('')}
  <circle cx="100" cy="140" r="66" fill="#17141f"/><circle cx="100" cy="140" r="54" fill="#fff"/>
  <path d="M82 118v18M118 118v18" stroke="#17141f" stroke-width="9" stroke-linecap="round"/><path d="M82 104v46M118 104v46" stroke="#17141f" stroke-width="2.500"/>
  <path d="M86 163q14 9 28 0-14-9-28 0z" fill="#df2f2a"/><path d="M55 110q8-40 52-38 36 3 40 34-46-18-92 4z" fill="#df2f2a"/><circle cx="104" cy="70" r="6" fill="#df2f2a"/></svg>`;

const glove = (x, y, r, m) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${m} 1)" fill="#fff" stroke="#17141f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-26 44c-4-18-8-28-8-42l-20-14c-9-7-2-19 9-14l20 11-7-46c-2-13 14-16 17-3l9 40 1-48c0-13 17-13 18 0l3 48 11-41c4-12 19-8 17 5l-8 46 9-19c6-11 20-4 15 8L38 14c-3 14-8 20-10 30z"/>
  <path d="M-28 42h58v17h-58z"/><path d="M-10 14c8 7 20 7 28 0" fill="none" stroke-width="4"/></g>`;
const mimeArt = `<svg viewBox="0 0 560 560" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Mímico de camisa listrada com as mãos em uma parede invisível, com cartas coloridas atrás">
  <defs><clipPath id="torso"><path d="M168 560c-4-90 8-150 60-170h104c52 20 64 80 60 170z"/></clipPath>
  <clipPath id="armL"><path d="M224 392c-52 6-84 40-104 74-18-26-30-62-32-108l-48 8c2 78 24 146 62 170 34 18 74-8 98-46z"/></clipPath>
  <clipPath id="armR"><path d="M336 392c52 6 84 40 104 74 18-26 30-62 32-108l48 8c-2 78-24 146-62 170-34 18-74-8-98-46z"/></clipPath>
  <clipPath id="face"><path d="M190 226c0-66 40-104 90-104s90 38 90 104c0 72-42 118-90 118s-90-46-90-118z"/></clipPath></defs>
  <circle cx="280" cy="300" r="250" fill="#ffdc70"/>
  ${[['pessoas', -40], ['animais', -20], ['objetos', 0], ['acoes', 20], ['filmes', 40]].map(([c, a]) => `<g transform="rotate(${a} 280 520)"><rect x="216" y="26" width="128" height="190" rx="16" fill="#17141f" opacity=".18" transform="translate(7 7)"/><rect x="216" y="26" width="128" height="190" rx="16" fill="#fff"/><rect x="225" y="35" width="110" height="172" rx="10" fill="${CAT[c].c}"/>${glyph(CAT[c].art, 252, 46, 56, CAT[c].on)}</g>`).join('')}
  ${[['armL', 1], ['armR', -1]].map(([k, d]) => `<g clip-path="url(#${k})"><rect width="560" height="560" fill="#fff"/><g stroke="#17141f" stroke-width="15">${[340, 372, 404, 436, 468, 500, 532].map(y => `<path d="M${d > 0 ? 20 : 540} ${y}l${d * 220} ${50}"/>`).join('')}</g></g>`).join('')}
  <g clip-path="url(#torso)"><rect x="140" y="370" width="280" height="200" fill="#fff"/><g fill="#17141f">${[404, 436, 468, 500, 532].map(y => `<rect x="140" y="${y}" width="280" height="16"/>`).join('')}</g><path d="M340 380h90v190h-60z" fill="#17141f" opacity=".14"/></g>
  <path d="M212 398 226 560M348 398 334 560" stroke="#df2f2a" stroke-width="17"/>
  <path d="M246 330h68v56q-34 34-68 0z" fill="#e9e2d6"/><path d="M222 384q58 40 116 0l8 18q-66 48-132 0z" fill="#df2f2a"/><path d="M272 414l-22 46 26-10 14 20 6-54z" fill="#b32020"/>
  <path d="M176 236c-14-90 34-138 104-138s118 48 104 138c-4 24-12 36-20 40V200H196v76c-8-4-16-16-20-40z" fill="#17141f"/>
  <g clip-path="url(#face)"><rect x="180" y="110" width="200" height="250" fill="#fffdf6"/><path d="M322 110h60v250h-90c44-40 54-150 30-250z" fill="#17141f" opacity=".09"/></g>
  <path d="M182 178c-34-44 22-112 112-104 78 6 118 62 92 98-60-22-136-22-204 6z" fill="#df2f2a"/><path d="M300 75c74 8 110 58 86 97-20-7-44-12-68-14 22-24 14-60-18-83z" fill="#b32020"/><path d="M182 178c68-28 144-28 204-6l-2 14c-62-18-136-18-200 6z" fill="#17141f"/><path d="M288 76q-2-20 12-24" stroke="#17141f" stroke-width="8" fill="none" stroke-linecap="round"/>
  <path d="M242 196v66M318 196v66" stroke="#17141f" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="242" cy="230" rx="13" ry="18" fill="#17141f"/><ellipse cx="318" cy="230" rx="13" ry="18" fill="#17141f"/><circle cx="247" cy="223" r="5" fill="#fff"/><circle cx="323" cy="223" r="5" fill="#fff"/>
  <path d="M220 204q20-20 42-6M298 198q22-14 42 6" fill="none" stroke="#17141f" stroke-width="6" stroke-linecap="round"/>
  <circle cx="218" cy="274" r="14" fill="#ff8d86"/><circle cx="342" cy="274" r="14" fill="#ff8d86"/>
  <path d="M274 252q-8 18 8 20" fill="none" stroke="#17141f" stroke-width="5" stroke-linecap="round"/>
  <path d="M256 304q12-14 24-4 12-10 24 4-24 20-48 0z" fill="#df2f2a"/>
  ${glove(66, 318, -8, 1)}${glove(494, 318, 8, -1)}
</svg>`;
