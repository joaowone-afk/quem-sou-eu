import { CITIES, ROUTES } from './map';
import type { Ticket } from './types';

/** Menor número de espaços entre duas cidades no mapa vazio (Dijkstra). */
export function mapDistance(from: number, to: number): number {
  const dist = CITIES.map(() => Infinity);
  const done = CITIES.map(() => false);
  dist[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const r of ROUTES) {
      const v = r.a === u ? r.b : r.b === u ? r.a : -1;
      if (v >= 0) dist[v] = Math.min(dist[v], dist[u] + r.length);
    }
  }
  return dist[to];
}

const PAIRS: [string, string][] = [
  ['Cidade Aurora', 'Cidade Imperial'], ['Porto Azul', 'Vale Verde'], ['Monte Real', 'Costa Dourada'],
  ['Nova Esperança', 'Vila Central'], ['Porto Azul', 'Costa Dourada'], ['Cabo Boreal', 'Cabo das Velas'],
  ['Farol do Norte', 'Campo Lírio'], ['Cidade Imperial', 'Porto Esmeralda'], ['Baía das Garças', 'Cidade Aurora'],
  ['Enseada Coral', 'Três Pontes'], ['Serra Gelada', 'Jacarandá'], ['Vila Rubi', 'Ferraria'],
  ['Passo do Corvo', 'Ouro Fino'], ['Pedra Branca', 'Boa Ventura'], ['Porto Marfim', 'Vila Central'],
  ['Santa Brisa', 'Cidade Aurora'], ['Mangueiral', 'Monte Real'], ['Solar do Vale', 'Alto Cedro'],
  ['Ponta Âmbar', 'Lagoa Serena'], ['Oásis Rosado', 'Ferraria'], ['Salinas', 'Três Pontes'],
  ['Rio Manso', 'Cidade Imperial'], ['Moinho Velho', 'Ouro Fino'], ['Vale Verde', 'Porto Esmeralda'],
  ['Campos do Ipê', 'Cidade Aurora'], ['Pontal do Sol', 'Nova Esperança'], ['Cachoeira Alta', 'Vila Central'],
  ['Cabo Boreal', 'Lagoa Serena'], ['Rio Manso', 'Vila Central'], ['Porto Azul', 'Vila Central'],
  ['Enseada Coral', 'Boa Ventura'], ['Miragem', 'Cachoeira Alta'], ['Cidade Aurora', 'Salinas'],
  ['Serra Gelada', 'Costa Dourada'], ['Pinhal Alto', 'Ferraria'], ['Baía das Garças', 'Engenho Novo'],
  ['Alto Cedro', 'Ponta Âmbar'], ['Santa Brisa', 'Porto Esmeralda'], ['Pedra Branca', 'Miragem'],
  ['Mangueiral', 'Campo Lírio'], ['Três Pontes', 'Duna Vermelha'], ['Vila Rubi', 'Monte Real'],
  ['Cidade Imperial', 'Ponta Âmbar'], ['Farol do Norte', 'Nova Esperança'], ['Costa Dourada', 'Duna Vermelha'],
  ['Cabo das Velas', 'Engenho Novo'], ['Cachoeira Alta', 'Solar do Vale'], ['Passo do Corvo', 'Lagoa Serena'],
];

const idOf = (name: string) => {
  const city = CITIES.find((c) => c.name === name);
  if (!city) throw new Error(`Cidade desconhecida: ${name}`);
  return city.id;
};

/** A pontuação é proporcional à distância mínima entre as cidades. */
export const TICKETS: Ticket[] = PAIRS.map(([x, y], id) => {
  const a = idOf(x);
  const b = idOf(y);
  return { id, a, b, points: Math.max(3, mapDistance(a, b)) };
});
