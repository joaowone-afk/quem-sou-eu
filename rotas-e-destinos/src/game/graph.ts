import { CITIES, ROUTES } from './map';
import type { GameState, Route } from './types';

export const routesOf = (state: GameState, player: number): Route[] =>
  ROUTES.filter((r) => state.claimed[r.id] === player);

/** Há caminho contínuo entre a e b usando somente estas rotas? */
export function isConnected(routes: Route[], a: number, b: number): boolean {
  const seen = new Set([a]);
  const queue = [a];
  while (queue.length) {
    const u = queue.pop()!;
    if (u === b) return true;
    for (const r of routes) {
      const v = r.a === u ? r.b : r.b === u ? r.a : -1;
      if (v >= 0 && !seen.has(v)) {
        seen.add(v);
        queue.push(v);
      }
    }
  }
  return false;
}

/**
 * Maior sequência contínua: trilha mais longa (em espaços) sem repetir rota,
 * podendo passar mais de uma vez pela mesma cidade.
 */
export function longestPath(routes: Route[]): number {
  if (!routes.length) return 0;
  const adj: { to: number; bit: bigint; len: number }[][] = CITIES.map(() => []);
  routes.forEach((r, i) => {
    const bit = 1n << BigInt(i);
    adj[r.a].push({ to: r.b, bit, len: r.length });
    adj[r.b].push({ to: r.a, bit, len: r.length });
  });
  const memo = new Map<string, number>();
  const walk = (city: number, used: bigint): number => {
    const key = `${city}:${used}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    let best = 0;
    for (const e of adj[city]) {
      if (used & e.bit) continue;
      best = Math.max(best, e.len + walk(e.to, used | e.bit));
    }
    memo.set(key, best);
    return best;
  };
  let best = 0;
  for (let c = 0; c < CITIES.length; c++) if (adj[c].length) best = Math.max(best, walk(c, 0n));
  return best;
}

export interface PathResult { cost: number; routes: number[] }

/** Caminho mais barato entre a e b, com custo por rota definido pelo chamador (Infinity = indisponível). */
export function cheapestPath(a: number, b: number, costOf: (r: Route) => number): PathResult | null {
  const dist = CITIES.map(() => Infinity);
  const via: (Route | null)[] = CITIES.map(() => null);
  const done = CITIES.map(() => false);
  const costs = ROUTES.map(costOf);
  dist[a] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) return null;
    if (u === b) break;
    done[u] = true;
    for (const r of ROUTES) {
      const v = r.a === u ? r.b : r.b === u ? r.a : -1;
      if (v < 0 || costs[r.id] === Infinity) continue;
      const d = dist[u] + costs[r.id];
      if (d < dist[v]) {
        dist[v] = d;
        via[v] = r;
      }
    }
  }
  const routes: number[] = [];
  for (let c = b; c !== a; ) {
    const r = via[c]!;
    routes.push(r.id);
    c = r.a === c ? r.b : r.a;
  }
  return { cost: dist[b], routes };
}
