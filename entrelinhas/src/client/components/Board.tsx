import { useEffect, useState, type CSSProperties } from 'react';
import { TRACK } from '../../engine/game';
import type { Player } from '../../engine/types';
import points from '../lib/track.json';
import { play } from '../lib/sound';
import { Avatar, Icon } from './ui';

const W = 600, H = 720;
const at = (s: number) => Math.min(Math.max(s, 0), TRACK);

/** Lugar de cada peça: na largada elas formam fila; numa casa dividida, abrem em roda. */
function place(pos: number, k: number, n: number): [number, number] {
  if (pos === 0) return [34 + k * 60, 690];
  const [x, y] = points[pos], a = (k / n) * Math.PI * 2 - (n === 2 ? 0 : Math.PI / 2), r = n === 1 ? 0 : n === 2 ? 23 : n < 4 ? 20 : 27;
  return [x + Math.cos(a) * r, y - 6 + Math.sin(a) * r];
}

/** O livro aberto com a trilha de 30 casas. Com "from", anima cada peça casa a casa. */
export function Board({ players, from, calm }: { players: Player[]; from?: Record<string, number>; calm?: boolean }) {
  const [shown, setShown] = useState<Record<string, number>>(() => Object.fromEntries(players.map((p) => [p.id, at(from?.[p.id] ?? p.score)])));
  useEffect(() => {
    if (calm) { setShown(Object.fromEntries(players.map((p) => [p.id, at(p.score)]))); return; }
    if (players.every((p) => shown[p.id] >= at(p.score))) return;
    const t = setTimeout(() => { play('hop'); setShown((s) => Object.fromEntries(players.map((p) => [p.id, Math.min(s[p.id] + 1, at(p.score))]))); }, 330);
    return () => clearTimeout(t);
  }, [shown, players, calm]);
  const top = Math.max(...players.map((p) => p.score));
  return (
    <div className="book">
      <div className="spread" role="img" aria-label={`Tabuleiro de ${TRACK} casas. ${players.map((p) => `${p.name}: ${p.score} pontos`).join('. ')}`}>
        <img src="./art/board.webp" alt="" />
        {points.slice(1).map(([x, y], i) => <i key={i} className={i === TRACK - 1 ? 'space end' : 'space'} style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}>{i + 1}</i>)}
        {players.map((p) => {
          const same = players.filter((q) => shown[q.id] === shown[p.id]), [x, y] = place(shown[p.id], same.indexOf(p), same.length);
          return <span key={p.id} className="piece" style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, '--c': p.color } as CSSProperties}><Avatar p={p} size={30} />{top > 0 && p.score === top && <em><Icon name="crown" size={15} /></em>}</span>;
        })}
      </div>
    </div>
  );
}

export function Scores({ players, gains }: { players: Player[]; gains?: Record<string, { base: number; bonus: number; total: number }> }) {
  const top = Math.max(...players.map((p) => p.score));
  return (
    <ol className="scores">
      {[...players].sort((a, b) => b.score - a.score).map((p) => (
        <li key={p.id}>
          <Avatar p={p} size={38} />
          <div><b>{p.name}{top > 0 && p.score === top && <span className="lead"><Icon name="crown" size={16} /> na frente</span>}</b><span className="bar"><i style={{ width: `${(at(p.score) / TRACK) * 100}%`, background: p.color }} /></span></div>
          {gains && <span className={gains[p.id].total ? 'gain' : 'gain zero'}>+{gains[p.id].total}</span>}
          <strong>{p.score}</strong>
        </li>
      ))}
    </ol>
  );
}
