import { useState } from 'react';
import { CHARACTERS } from '../shared/characters';
import { Face } from './Face';
import { Local, type Saved } from './Local';

export function App({ saved }: { saved?: Saved }) {
  const [playing, setPlaying] = useState(!!saved);
  if (playing) return <Local saved={saved} />;

  return (
    <main className="mx-auto max-w-sm p-6 text-center">
      <h1 className="text-4xl font-black">👀 Olho no Olho</h1>
      <p className="mt-2 opacity-80">Dois jogadores, um celular. Descubra o personagem secreto do outro.</p>
      <div className="my-5 grid grid-cols-4 gap-2">
        {[2, 6, 9, 13].map((i) => <div key={i} className="rounded-lg bg-amber-100"><Face c={CHARACTERS[i]} /></div>)}
      </div>
      <button className="btn btn-main w-full" onClick={() => setPlaying(true)}>Jogar</button>
    </main>
  );
}
