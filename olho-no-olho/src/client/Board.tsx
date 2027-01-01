import { useState } from 'react';
import { CHARACTERS, QUESTIONS } from '../shared/characters';
import { candidates, type Action, type Entry, type View } from '../shared/game';
import { Face } from './Face';

const question = (id: string) => QUESTIONS.find((q) => q.id === id)!;

function describe(e: Entry, mine: boolean, rival: string) {
  const who = mine ? 'Você' : rival;
  if (e.kind === 'ask') return `${who}: ${question(e.question).text} ${e.answer ? 'SIM' : 'NÃO'}`;
  return `${who} chutou ${CHARACTERS[e.character].name}: ${e.correct ? 'acertou!' : 'errou!'}`;
}

interface Props {
  view: View;
  act: (a: Action) => void;
  rival: string;
  /** Cartas abaixadas por quem está vendo o tabuleiro. */
  down: number[];
  setDown: (down: number[]) => void;
  /** No mesmo celular: entrega o aparelho quando a jogada termina. */
  pass?: () => void;
}

export function Board({ view, act, rival, down, setDown, pass }: Props) {
  const [guessing, setGuessing] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);

  const over = view.winner !== null;
  const myTurn = !over && view.turn === view.you;
  const asked = new Set(view.log.flatMap((e) => (e.kind === 'ask' && e.by === view.you ? [e.question] : [])));
  const possible = candidates(view.log, view.you);
  const outdated = possible.length && CHARACTERS.some((c) => !possible.includes(c.id) && !down.includes(c.id));

  const tap = (id: number) => {
    if (guessing) return setTarget(id);
    setDown(down.includes(id) ? down.filter((x) => x !== id) : [...down, id]);
  };
  const cancel = () => { setGuessing(false); setTarget(null); };

  return (
    <main className="mx-auto max-w-3xl px-3 pb-56">
      <section className="my-2 flex items-center gap-3 rounded-2xl bg-white/10 p-2">
        <div className="w-16 shrink-0 rounded-lg bg-amber-100"><Face c={CHARACTERS[view.yourSecret]} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-xs opacity-70">Seu personagem secreto</p>
          <p className="text-lg font-bold">{CHARACTERS[view.yourSecret].name}</p>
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
        <div className="mx-auto max-w-3xl">
          <ul data-testid="log" className="mb-2 max-h-20 overflow-y-auto text-sm">
            {[...view.log].reverse().map((e, i) => (
              <li key={view.log.length - i} className={i === 0 ? 'font-bold text-amber-300' : 'opacity-60'}>
                {describe(e, e.by === view.you, rival)}
              </li>
            ))}
          </ul>

          {over ? (
            <div className="text-center">
              <p className="text-xl font-black">{view.winner === view.you ? '🎉 Você venceu!' : `${rival} venceu.`}</p>
              <p className="mb-2 text-sm">O personagem do rival era <b>{CHARACTERS[view.theirSecret!].name}</b>.</p>
              <button className="btn btn-main w-full" onClick={() => act({ type: 'rematch' })}>Jogar de novo</button>
            </div>
          ) : guessing ? (
            <div className="text-center">
              <p className="mb-2 text-sm">{target === null ? 'Toque no personagem do seu palpite.' : `Errar faz você perder. É ${CHARACTERS[target].name}?`}</p>
              <div className="flex gap-2">
                <button className="btn flex-1" onClick={cancel}>Voltar</button>
                <button
                  className="btn btn-main flex-1"
                  disabled={target === null || !myTurn}
                  onClick={() => { act({ type: 'guess', character: target! }); cancel(); }}
                >
                  Confirmar palpite
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="mb-2 text-center text-sm font-bold">
                {myTurn ? 'Sua vez!' : pass ? 'Abaixe suas cartas e passe o celular.' : `Vez do ${rival}…`}
              </p>
              <div className="flex gap-2">
                {!myTurn && pass ? (
                  <button className="btn btn-main flex-1" onClick={pass}>Passar o celular</button>
                ) : (
                  <>
                    <button className="btn btn-main flex-1" disabled={!myTurn} onClick={() => setAsking(true)}>Perguntar</button>
                    <button className="btn flex-1" disabled={!myTurn} onClick={() => setGuessing(true)}>Dar palpite</button>
                  </>
                )}
                <button className="btn" disabled={!outdated} title="Abaixa quem já foi descartado pelas respostas" onClick={() => setDown(CHARACTERS.map((c) => c.id).filter((id) => !possible.includes(id)))}>
                  Abaixar ⤵
                </button>
              </div>
            </>
          )}
        </div>
      </footer>

      {asking && myTurn && (
        <div role="dialog" aria-label="Perguntas" className="fixed inset-0 z-10 overflow-y-auto bg-slate-950/95 p-4">
          <div className="mx-auto max-w-md">
            <button className="btn mb-3 w-full" onClick={() => setAsking(false)}>Fechar</button>
            {[...new Set(QUESTIONS.map((q) => q.group))].map((group) => (
              <div key={group} className="mb-4">
                <h2 className="mb-1 text-sm font-bold uppercase opacity-70">{group}</h2>
                <div className="grid grid-cols-2 gap-2">
                  {QUESTIONS.filter((q) => q.group === group).map((q) => (
                    <button key={q.id} data-question={q.id} className="btn text-sm" disabled={asked.has(q.id)} onClick={() => { act({ type: 'ask', question: q.id }); setAsking(false); }}>
                      {q.text}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
