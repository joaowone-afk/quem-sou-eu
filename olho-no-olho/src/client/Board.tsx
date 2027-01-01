import { useState } from 'react';
import { CHARACTERS } from '../shared/characters';
import { other, type Action, type Seat, type State } from '../shared/game';
import { Face } from './Face';
import { name } from './name';

interface Props {
  state: State;
  /** Quem está olhando este tabuleiro. */
  me: Seat;
  passLabel: string;
  /** Há uma jogada sendo enviada ao outro aparelho. */
  busy?: boolean;
  act: (a: Action) => void;
  /** Cartas abaixadas por quem está com o celular. */
  down: number[];
  setDown: (down: number[]) => void;
}

export function Board({ state, me, passLabel, busy, act, down, setDown }: Props) {
  const [guessing, setGuessing] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const myTurn = state.turn === me;
  const over = state.winner !== null;

  const tap = (id: number) => {
    if (guessing) return setTarget(id);
    setDown(down.includes(id) ? down.filter((x) => x !== id) : [...down, id]);
  };
  const cancel = () => { setGuessing(false); setTarget(null); };

  return (
    <main className="mx-auto max-w-3xl px-3 pb-44">
      <section className="my-2 flex items-center gap-3 rounded-2xl bg-white/10 p-2">
        <div className="w-16 shrink-0 rounded-lg bg-amber-100"><Face c={CHARACTERS[state.secrets[me]]} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-xs opacity-70">{name(me)}, seu personagem é</p>
          <p className="text-lg font-bold">{CHARACTERS[state.secrets[me]].name}</p>
        </div>
        <p className="text-right text-sm" aria-live="polite">
          <b className="block text-2xl">{CHARACTERS.length - down.length}</b>em pé
        </p>
      </section>

      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {CHARACTERS.map((c) => {
          const lowered = down.includes(c.id);
          return (
            <button
              key={c.id}
              data-card={c.id}
              aria-pressed={lowered}
              disabled={over}
              onClick={() => tap(c.id)}
              className={`overflow-hidden rounded-lg text-slate-900 transition ${lowered && !guessing ? 'scale-95 bg-slate-500 opacity-30 grayscale' : 'bg-amber-100'} ${guessing ? 'ring-2 ring-rose-400' : ''}`}
            >
              <Face c={c} />
              <span className="block bg-white text-xs font-bold">{c.name}</span>
            </button>
          );
        })}
      </div>

      <footer className="fixed inset-x-0 bottom-0 border-t border-white/20 bg-slate-950/95 p-3">
        <div className="mx-auto max-w-3xl text-center">
          {over ? (
            <>
              <p className="text-xl font-black">🎉 {name(state.winner!)} venceu!</p>
              <p className="mb-2 text-sm">
                {name(state.turn)} chutou <b>{CHARACTERS[state.guess!].name}</b> e {state.winner === state.turn ? 'acertou' : 'errou'}. O
                personagem do {name(other(state.turn))} era <b>{CHARACTERS[state.secrets[other(state.turn)]].name}</b>.
              </p>
              <button className="btn btn-main w-full" disabled={busy} onClick={() => act({ type: 'rematch' })}>Jogar de novo</button>
            </>
          ) : guessing ? (
            <>
              <p className="mb-2 text-sm">{target === null ? 'Toque no personagem do seu palpite.' : `Errar faz você perder. É ${CHARACTERS[target].name}?`}</p>
              <div className="flex gap-2">
                <button className="btn flex-1" onClick={cancel}>Voltar</button>
                <button className="btn btn-main flex-1" disabled={target === null || !myTurn || busy} onClick={() => { act({ type: 'guess', character: target! }); cancel(); }}>
                  Confirmar palpite
                </button>
              </div>
            </>
          ) : myTurn ? (
            <div className="flex gap-2">
              <button className="btn btn-main flex-1" disabled={busy} onClick={() => act({ type: 'pass' })}>{passLabel}</button>
              <button className="btn" onClick={() => setGuessing(true)}>Dar palpite</button>
            </div>
          ) : (
            <p className="py-3 font-bold">Vez do {name(state.turn)}…</p>
          )}
        </div>
      </footer>
    </main>
  );
}
