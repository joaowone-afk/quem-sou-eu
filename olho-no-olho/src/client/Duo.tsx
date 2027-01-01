// Dois aparelhos: a partida fica no banco da página (Claude) e aparece nos dois ao vivo.
// As cartas abaixadas são de cada aparelho e não saem dele.
import { useEffect, useState } from 'react';
import { apply, newRound, type Action, type Seat, type State } from '../shared/game';
import { Board } from './Board';
import { name } from './name';

interface Doc {
  set(data: object): Promise<void>;
  onSnapshot(
    next: (snap: { exists: boolean; data(): unknown; metadata: { fromCache: boolean } }) => void,
    error: (e: unknown) => void,
  ): () => void;
}
export interface Db { doc(path: string): Doc }

export async function connect(): Promise<Db | null> {
  const claude = (window as { claude?: { use?: (n: string) => Promise<Db | null> } }).claude;
  return (await claude?.use?.('db').catch(() => null)) ?? null;
}

const GAME = 'games/current';

function loadDown(key: string): number[] {
  try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
}

export function Duo({ db, me, leave }: { db: Db; me: Seat; leave: () => void }) {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [restarting, setRestarting] = useState(false);

  const save = async (next: State) => {
    setBusy(true);
    try {
      await db.doc(GAME).set(next);
      setProblem('');
    } catch {
      setProblem('Não consegui enviar a jogada. Confira a internet e tente de novo.');
    }
    setBusy(false);
  };

  useEffect(() => {
    let creating = false;
    const slow = setTimeout(() => setProblem('Sem conexão com a partida. Confira a internet.'), 10_000);
    const stop = db.doc(GAME).onSnapshot(
      (snap) => {
        if (!snap.metadata.fromCache) { clearTimeout(slow); setProblem(''); }
        if (snap.exists) setState(snap.data() as State);
        else if (!snap.metadata.fromCache && !creating) { creating = true; void save(newRound()); }
      },
      () => { clearTimeout(slow); setProblem('Perdi a conexão com a partida. Recarregue a página.'); },
    );
    return () => { clearTimeout(slow); stop(); };
  }, [db]);

  const banner = problem && <p role="alert" className="m-2 rounded-lg bg-rose-600 p-2 text-center text-sm">{problem}</p>;

  if (!state) {
    return (
      <main className="p-8 text-center">
        {banner}
        <p className="my-4 opacity-70">Abrindo a partida…</p>
        <button className="btn" onClick={leave}>Voltar</button>
      </main>
    );
  }

  const act = (a: Action) => void save(apply(state, a));
  const key = `olho:${me}:${state.round}:${state.secrets.join('-')}`;

  return (
    <>
      {banner}
      <div className="mx-auto flex max-w-3xl justify-between px-3 pt-2 text-sm">
        <button className="underline opacity-70" onClick={leave}>Trocar de jogador</button>
        {restarting ? (
          <span className="flex gap-3">
            <button className="font-bold text-rose-300 underline" onClick={() => { setRestarting(false); void save(newRound(state.round + 1)); }}>
              Apagar e recomeçar
            </button>
            <button className="underline opacity-70" onClick={() => setRestarting(false)}>Cancelar</button>
          </span>
        ) : (
          <button className="underline opacity-70" onClick={() => setRestarting(true)}>Nova partida</button>
        )}
      </div>
      <Cards key={key} storageKey={key} state={state} me={me} busy={busy} act={act} />
    </>
  );
}

function Cards({ storageKey, ...board }: { storageKey: string; state: State; me: Seat; busy: boolean; act: (a: Action) => void }) {
  const [down, setDown] = useState(() => loadDown(storageKey));
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(down)); } catch { /* sem armazenamento */ }
  }, [storageKey, down]);
  return <Board {...board} passLabel={`Passar a vez para o ${name(board.me === 0 ? 1 : 0)}`} down={down} setDown={setDown} />;
}
