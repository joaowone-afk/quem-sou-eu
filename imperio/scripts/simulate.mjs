// Simula partidas só com IA para avaliar equilíbrio: node scripts/simulate.mjs [partidas] [rodadas]
import { createGame, apply } from '../src/engine/engine.js';
import { decide } from '../src/engine/ai.js';

const games = Number(process.argv[2] || 200);
const maxRounds = Number(process.argv[3] || 200);
const levels = ['facil', 'normal', 'dificil', 'normal'];
const wins = {}, rounds = [], types = {};
let knockouts = 0;
for (let g = 0; g < games; g++) {
  const order = levels.map((_, i) => levels[(i + g) % 4]);
  let s = createGame({ players: order.map((ai, i) => ({ name: `IA${i}`, ai })), maxRounds, seed: g * 7919 + 1 });
  while (s.phase !== 'over') {
    const a = decide(s);
    types[a.type] = (types[a.type] || 0) + 1;
    s = apply(s, a);
  }
  const champion = s.players[s.result.champion].ai;
  wins[champion] = (wins[champion] || 0) + 1;
  if (s.result.reason === 'falencia') { knockouts++; rounds.push(s.round); }
}
rounds.sort((a, b) => a - b);
console.log({ games, wins, nocautes: knockouts, medianaRodadas: rounds[rounds.length >> 1], acoes: types });
