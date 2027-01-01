import { useEffect, useState } from 'react';
import { CHARACTERS } from '../shared/characters';
import { Face } from './Face';
import type { Seat } from '../shared/game';
import { connect, Duo, type Db } from './Duo';
import { Local, type Saved } from './Local';
import { name } from './name';

export function App({ saved }: { saved?: Saved }) {
  const [playing, setPlaying] = useState(!!saved);
  const [seat, setSeat] = useState<Seat | null>(null);
  /** `null` fora do Claude (arquivo aberto no aparelho): só há o modo de um aparelho. */
  const [db, setDb] = useState<Db | null>(null);
  useEffect(() => { connect().then(setDb); }, []);

  if (playing) return <Local saved={saved} />;
  if (db && seat !== null) return <Duo db={db} me={seat} leave={() => setSeat(null)} />;

  return (
    <main className="mx-auto max-w-sm p-6 text-center">
      <h1 className="text-4xl font-black">👀 Olho no Olho</h1>
      <p className="mt-2 opacity-80">Descubra o personagem secreto do outro.</p>
      <div className="my-5 grid grid-cols-4 gap-2">
        {[2, 6, 9, 13].map((i) => <div key={i} className="rounded-lg bg-amber-100"><Face c={CHARACTERS[i]} /></div>)}
      </div>
      {db ? (
        <>
          <p className="mb-2 font-bold">Dois aparelhos: quem é este?</p>
          <div className="flex gap-2">
            {([0, 1] as const).map((s) => (
              <button key={s} className="btn btn-main flex-1" onClick={() => setSeat(s)}>Sou o {name(s)}</button>
            ))}
          </div>
          <button className="btn mt-4 w-full" onClick={() => setPlaying(true)}>Jogar em um aparelho só</button>
        </>
      ) : (
        <button className="btn btn-main w-full" onClick={() => setPlaying(true)}>Jogar em um aparelho só</button>
      )}
    </main>
  );
}
