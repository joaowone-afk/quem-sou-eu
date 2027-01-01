// Duas pessoas no mesmo aparelho: uma tela neutra separa os turnos.
import { useState } from 'react';
import { apply, newRound, viewFor, type Action, type Seat } from '../shared/game';
import { Board } from './Board';

const name = (s: Seat) => `Jogador ${s + 1}`;

export function Local() {
  const [state, setState] = useState(() => newRound());
  /** Quem está com o celular. */
  const [holder, setHolder] = useState<Seat>(state.turn);
  const [covered, setCovered] = useState(true);
  const [down, setDown] = useState<[number[], number[]]>([[], []]);
  const rival: Seat = holder === 0 ? 1 : 0;

  const pass = () => { setHolder(state.turn); setCovered(true); };

  const act = (a: Action) => {
    if (a.type !== 'rematch') return setState(apply(state, holder, a) ?? state);
    const one = apply(state, 0, a) ?? state;
    const next = apply(one, 1, a) ?? one;
    setState(next);
    setDown([[], []]);
    setHolder(next.turn);
    setCovered(true);
  };

  if (covered) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-8 text-center">
        <p className="text-6xl">🙈</p>
        <p className="mt-4 opacity-70">Passe o celular para o</p>
        <h1 className="mb-2 text-4xl font-black">{name(holder)}</h1>
        <p className="mb-6 text-sm opacity-70">{name(rival)}, não olhe!</p>
        <button className="btn btn-main" onClick={() => setCovered(false)}>Sou o {name(holder)}</button>
      </main>
    );
  }

  return (
    <Board
      key={`${state.round}-${holder}`}
      view={viewFor(state, holder)}
      act={act}
      rival={name(rival)}
      down={down[holder]}
      setDown={(d) => setDown(holder === 0 ? [d, down[1]] : [down[0], d])}
      pass={pass}
    />
  );
}
