// Duas pessoas no mesmo aparelho: uma tela neutra separa as vezes.
import { useState } from 'react';
import { CHARACTERS } from '../shared/characters';
import { apply, newRound, other, type Action, type Seat, type State } from '../shared/game';
import { Board } from './Board';
import { Face } from './Face';
import { name } from './name';

export interface Saved {
  state: State;
  intro: Seat | null;
  down: [number[], number[]];
}

export const snapshot: { current?: Saved } = {};

export function Local({ saved }: { saved?: Saved }) {
  const [state, setState] = useState(() => saved?.state ?? newRound());
  // Sempre volta pela tela neutra, para não mostrar o segredo à pessoa errada.
  const [covered, setCovered] = useState(true);
  /** Antes da 1ª pergunta, cada um vê o próprio personagem para poder responder. */
  const [intro, setIntro] = useState<Seat | null>(saved ? saved.intro : state.turn);
  const [down, setDown] = useState<[number[], number[]]>(saved?.down ?? [[], []]);
  const holder = intro ?? state.turn;
  snapshot.current = { state, intro, down };

  const act = (a: Action) => {
    const next = apply(state, a);
    setState(next);
    if (a.type === 'guess') return;
    if (a.type === 'rematch') {
      setDown([[], []]);
      setIntro(next.turn);
    }
    setCovered(true);
  };

  const seen = () => {
    // Quem começa vê primeiro; depois o outro; então o jogo volta para quem começa.
    setIntro(holder === state.turn ? other(holder) : null);
    setCovered(true);
  };

  if (covered) {
    return (
      <Screen>
        <p className="text-6xl">🙈</p>
        <p className="mt-4 opacity-70">Passe o celular para o</p>
        <h1 className="mb-2 text-4xl font-black">{name(holder)}</h1>
        <p className="mb-6 text-sm opacity-70">{name(other(holder))}, não olhe!</p>
        <button className="btn btn-main" onClick={() => setCovered(false)}>Sou o {name(holder)}</button>
      </Screen>
    );
  }

  if (intro !== null) {
    const c = CHARACTERS[state.secrets[intro]];
    return (
      <Screen>
        <p className="opacity-70">{name(intro)}, seu personagem é</p>
        <div className="mx-auto my-4 w-48 rounded-2xl bg-amber-100"><Face c={c} /></div>
        <h1 className="mb-6 text-4xl font-black">{c.name}</h1>
        <button className="btn btn-main" onClick={seen}>Já vi, passar o celular</button>
      </Screen>
    );
  }

  return (
    <Board
      key={`${state.round}-${holder}`}
      state={state}
      me={holder}
      passLabel="Passar o celular"
      act={act}
      down={down[holder]}
      setDown={(d) => setDown(holder === 0 ? [d, down[1]] : [down[0], d])}
    />
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-8 text-center">{children}</main>;
}
