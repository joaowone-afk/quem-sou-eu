// Joga partidas completas só com IA, conferindo invariantes a cada ação.
import { createGame, apply } from '../src/engine/engine.js';
import { decide } from '../src/engine/ai.js';
import { GROUPS, groupMembers } from '../src/engine/board.js';

const balanced = (s) => s.players.reduce((n, p) => n + p.cash, 0) === s.bankPaid;
const invariants = (s) => {
  if (!balanced(s)) throw new Error('caixa não fecha');
  for (const p of s.players) {
    if (!Number.isInteger(p.cash) || p.cash < 0) throw new Error(`saldo inválido ${p.cash}`);
    if (p.invested !== p.fixed.reduce((a, b) => a + b, 0)) throw new Error('investimentos divergentes');
  }
  for (const g of Object.keys(GROUPS)) {
    const m = groupMembers(g).map((i) => s.props[i]);
    const levels = m.map((x) => x.level);
    if (Math.max(...levels) - Math.min(...levels) > 1) throw new Error('construção desigual');
    if (Math.max(...levels) > 0 && m.some((x) => x.mortgaged || x.owner === null || x.owner !== m[0].owner)) throw new Error('construção irregular');
  }
  for (const x of Object.values(s.props)) if (x.owner !== null && s.players[x.owner].bankrupt) throw new Error('dono falido');
};

const levels = ['facil', 'normal', 'dificil'];
export function playSeeds(first, last) {
  for (let seed = first; seed <= last; seed++) {
    const n = 2 + (seed % 5);
    let s = createGame({ players: Array.from({ length: n }, (_, i) => ({ name: `IA${i}`, ai: levels[(i + seed) % 3] })), maxRounds: 60, seed });
    let x = seed;
    const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (s.phase !== 'over') {
      s = apply(s, decide(s, rnd));
      invariants(s);
      if (++guard > 40000) throw new Error(`partida ${seed} não termina: fase ${s.phase}`);
    }
    if (s.players[s.result.champion].bankrupt) throw new Error('campeão falido');
  }
}
