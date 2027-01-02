import type { City, Route, RouteColor } from './types';

/** Largura e altura do tabuleiro, em unidades do SVG. */
export const BOARD = { w: 1500, h: 960 };

type Anchor = City['anchor'];

/** Região fictícia de Vastamar: [nome, x, y, âncora do rótulo, dx, dy]. */
const CITY_DATA: [string, number, number, Anchor, number, number][] = [
  ['Porto Azul', 120, 190, 'end', -17, 5],
  ['Farol do Norte', 268, 92, 'middle', 0, -19],
  ['Pinhal Alto', 415, 165, 'start', 17, 5],
  ['Vale Verde', 275, 262, 'start', 6, 31],
  ['Baía das Garças', 150, 345, 'end', -17, 5],
  ['Pedra Branca', 590, 92, 'middle', 0, -19],
  ['Campo Lírio', 480, 278, 'middle', 0, 29],
  ['Cidade Aurora', 655, 215, 'end', -13, -12],
  ['Monte Real', 805, 130, 'start', 13, 22],
  ['Serra Gelada', 985, 80, 'middle', 0, -19],
  ['Três Pontes', 778, 320, 'start', 13, 22],
  ['Alto Cedro', 935, 232, 'end', -13, -12],
  ['Passo do Corvo', 1130, 165, 'middle', 0, -23],
  ['Cabo Boreal', 1350, 95, 'middle', 0, -19],
  ['Vila Rubi', 1300, 232, 'start', 17, 5],
  ['Miragem', 1130, 305, 'start', 13, 22],
  ['Moinho Velho', 232, 415, 'start', 13, 22],
  ['Nova Esperança', 398, 402, 'end', -13, -12],
  ['Vila Central', 585, 392, 'start', 16, 0],
  ['Lagoa Serena', 660, 430, 'start', 17, 5],
  ['Cidade Imperial', 900, 395, 'end', -17, 5],
  ['Ouro Fino', 1045, 440, 'start', 13, 22],
  ['Pontal do Sol', 1245, 388, 'middle', 0, -24],
  ['Porto Marfim', 1372, 350, 'start', 17, 5],
  ['Enseada Coral', 132, 520, 'end', -17, 5],
  ['Rio Manso', 310, 545, 'start', 13, 22],
  ['Santa Brisa', 165, 655, 'end', -17, 5],
  ['Jacarandá', 505, 560, 'end', -17, 5],
  ['Engenho Novo', 578, 598, 'start', 13, 22],
  ['Ferraria', 815, 585, 'start', 17, 5],
  ['Campos do Ipê', 960, 560, 'end', -17, 5],
  ['Salinas', 1135, 590, 'start', 13, 22],
  ['Costa Dourada', 1348, 530, 'start', 17, 5],
  ['Mangueiral', 330, 700, 'start', 17, 5],
  ['Cabo das Velas', 135, 820, 'middle', 0, 29],
  ['Solar do Vale', 450, 815, 'middle', 0, 29],
  ['Boa Ventura', 585, 745, 'end', -13, -12],
  ['Porto Esmeralda', 735, 845, 'middle', 0, 29],
  ['Cachoeira Alta', 805, 715, 'end', -13, -12],
  ['Duna Vermelha', 980, 815, 'middle', 0, 29],
  ['Oásis Rosado', 1045, 768, 'start', 13, 22],
  ['Ponta Âmbar', 1290, 765, 'middle', 0, 29],
];

export const CITIES: City[] = CITY_DATA.map(([name, x, y, anchor, dx, dy], id) => ({ id, name, x, y, anchor, dx, dy }));

const CODE: Record<string, RouteColor> = {
  r: 'red', b: 'blue', g: 'green', y: 'yellow', k: 'black', w: 'white', o: 'orange', p: 'pink', x: 'gray',
};

/** [cidadeA, cidadeB, espaços, cores]: duas letras = rota dupla, x = cinza (qualquer cor). */
const ROUTE_DATA: [number, number, number, string][] = [
  [0, 1, 3, 'x'], [0, 3, 3, 'p'], [0, 4, 3, 'o'], [1, 2, 3, 'k'], [1, 3, 3, 'o'], [1, 5, 6, 'b'],
  [2, 3, 3, 'bg'], [2, 5, 4, 'o'], [2, 6, 2, 'p'], [3, 4, 3, 'ry'], [3, 6, 4, 'x'], [4, 16, 2, 'pg'],
  [4, 24, 3, 'w'], [5, 6, 4, 'w'], [5, 8, 5, 'r'], [6, 7, 4, 'x'], [7, 8, 3, 'w'], [7, 10, 3, 'p'],
  [7, 18, 4, 'x'], [8, 9, 4, 'p'], [8, 10, 4, 'g'], [9, 11, 3, 'x'], [9, 12, 3, 'o'], [9, 13, 6, 'y'],
  [10, 11, 4, 'ry'], [10, 19, 3, 'b'], [11, 12, 4, 'xb'], [11, 15, 4, 'k'], [11, 20, 3, 'g'],
  [12, 13, 5, 'g'], [12, 14, 4, 'wr'], [12, 15, 3, 'y'], [13, 14, 3, 'b'], [14, 15, 4, 'p'],
  [14, 23, 3, 'y'], [15, 21, 3, 'r'], [16, 17, 3, 'b'], [16, 24, 3, 'x'], [16, 25, 3, 'x'],
  [17, 18, 4, 'wg'], [17, 25, 3, 'k'], [17, 27, 4, 'x'], [18, 19, 1, 'x'], [18, 27, 4, 'kr'],
  [19, 28, 4, 'op'], [19, 29, 5, 'k'], [20, 21, 3, 'pk'], [20, 29, 4, 'y'], [20, 30, 3, 'br'],
  [21, 22, 4, 'wo'], [21, 30, 3, 'x'], [22, 23, 2, 'r'], [22, 31, 5, 'p'], [22, 32, 3, 'gy'],
  [23, 32, 4, 'k'], [24, 25, 4, 'x'], [24, 26, 3, 'x'], [25, 26, 4, 'b'], [26, 33, 3, 'r'],
  [26, 34, 3, 'y'], [27, 28, 1, 'wx'], [27, 33, 5, 'y'], [27, 35, 6, 'b'], [28, 29, 5, 'x'],
  [28, 36, 3, 'k'], [29, 38, 2, 'xr'], [30, 31, 3, 'wg'], [30, 40, 5, 'o'], [31, 32, 5, 'x'],
  [31, 40, 4, 'kx'], [31, 41, 5, 'x'], [32, 41, 5, 'o'], [33, 34, 5, 'x'], [33, 35, 3, 'w'],
  [34, 35, 6, 'x'], [35, 36, 3, 'g'], [36, 37, 4, 'x'], [36, 38, 5, 'w'], [37, 38, 3, 'o'],
  [37, 39, 5, 'g'], [38, 39, 4, 'bp'], [39, 40, 1, 'x'], [40, 41, 5, 'y'],
];

function buildRoutes(): Route[] {
  const routes: Route[] = [];
  for (const [a, b, length, colors] of ROUTE_DATA) {
    const first = routes.length;
    const double = colors.length === 2;
    [...colors].forEach((c, i) => {
      routes.push({ id: first + i, a, b, length, color: CODE[c], twin: double ? first + 1 - i : null });
    });
  }
  return routes;
}

export const ROUTES: Route[] = buildRoutes();

export const ROUTE_POINTS: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 };

export const cityName = (id: number) => CITIES[id].name;
export const routeName = (r: Route) => `${cityName(r.a)} – ${cityName(r.b)}`;
