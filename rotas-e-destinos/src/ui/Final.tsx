import { useMemo, useState } from 'react';
import { computeResults, handSize, ticketLabel, WAGONS } from '../game/engine';
import { TICKETS } from '../game/tickets';
import type { GameState } from '../game/types';
import { Confetti } from './common';
import { Wagon } from './theme';

interface Props { game: GameState; onReplay: () => void; onExit: () => void; onBoard: () => void }

export function Final({ game, onReplay, onExit, onBoard }: Props) {
  const results = useMemo(() => computeResults(game), [game]);
  const [stats, setStats] = useState(false);
  const winners = results.filter((r) => r.rank === 1).map((r) => game.players[r.player]);
  return (
    <div className="final" role="dialog" aria-modal="true" aria-label="Resultado da partida">
      <Confetti />
      <div className="winner" style={{ '--pc': winners[0].color } as React.CSSProperties}>
        <div className="parade" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <Wagon key={i} color="#14292d" size={92} />)}</div>
        <h2>{winners.map((w) => w.name).join(' e ')} {winners.length > 1 ? 'venceram!' : 'venceu!'}</h2>
        <p>{results[0].total} pontos</p>
      </div>
      {!stats ? (
        <div className="scroll">
          <table className="ranking">
            <thead><tr><th>Posição</th><th>Rotas</th><th>Objetivos</th><th>Penalidades</th><th>Sequência</th><th>Total</th></tr></thead>
            <tbody>
              {results.map((r, i) => {
                const p = game.players[r.player];
                return (
                  <tr key={r.player} style={{ animationDelay: `${0.25 + i * 0.18}s` }} className={r.rank === 1 ? 'first' : ''}>
                    <th scope="row"><em>{r.rank}º</em><Wagon color={p.color} size={30} /><span>{p.name}</span></th>
                    <td data-l="Rotas">{r.routePoints}</td>
                    <td data-l="Objetivos">+{r.ticketPoints}</td>
                    <td data-l="Penalidades">{r.penalty ? `−${r.penalty}` : 0}</td>
                    <td data-l="Sequência">{r.longestBonus ? `+${r.longestBonus}` : 0}</td>
                    <td data-l="Total"><strong>{r.total}</strong></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="stats">
          {results.map((r) => {
            const p = game.players[r.player];
            const facts: [string, string | number][] = [
              ['Rotas conquistadas', Object.values(game.claimed).filter((o) => o === r.player).length],
              ['Vagões usados', `${WAGONS - p.wagons} de ${WAGONS}`],
              ['Maior sequência', `${r.longestLength} espaços`],
              ['Cartas do baralho', p.stats.cardsFromDeck], ['Cartas da mesa', p.stats.cardsFromMarket],
              ['Locomotivas compradas', p.stats.locosDrawn], ['Cartas que sobraram', handSize(p.hand)], ['Turnos jogados', p.stats.turns],
            ];
            return (
              <section key={r.player} style={{ '--pc': p.color } as React.CSSProperties}>
                <h3><Wagon color={p.color} size={34} />{p.name}</h3>
                <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <ul>
                  {r.completed.map((t) => <li key={t}><span>✓ {ticketLabel(t)}</span><b>+{TICKETS[t].points}</b></li>)}
                  {r.failed.map((t) => <li key={t} className="failed"><span>✗ {ticketLabel(t)}</span><b>−{TICKETS[t].points}</b></li>)}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <div className="actions">
        <button className="primary" onClick={onReplay}>Jogar novamente</button>
        <button onClick={() => setStats(!stats)}>{stats ? 'Ver ranking' : 'Ver estatísticas da partida'}</button>
        <button onClick={onBoard}>Ver o tabuleiro</button>
        <button onClick={onExit}>Voltar ao menu</button>
      </div>
    </div>
  );
}
