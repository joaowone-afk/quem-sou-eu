import { useEffect, useState } from 'react';
import { botMove, type Level } from '../shared/bot';
import { apply, newRound, viewFor, type Action } from '../shared/game';
import { Board } from './Board';

export function Solo({ level }: { level: Level }) {
  const [state, setState] = useState(() => newRound());
  const [down, setDown] = useState<number[]>([]);

  useEffect(() => {
    if (state.winner !== null || state.turn !== 1) return;
    const timer = setTimeout(() => setState((s) => apply(s, 1, botMove(s.log, 1, level)) ?? s), 1100);
    return () => clearTimeout(timer);
  }, [state, level]);

  const act = (a: Action) => {
    if (a.type === 'rematch') setDown([]);
    setState((s) => {
      const next = apply(s, 0, a) ?? s;
      // O computador sempre aceita a revanche.
      return a.type === 'rematch' ? (apply(next, 1, a) ?? next) : next;
    });
  };

  return <Board key={state.round} view={viewFor(state, 0)} act={act} rival="Computador" down={down} setDown={setDown} />;
}
