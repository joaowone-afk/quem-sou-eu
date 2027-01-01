import { useState } from 'react';
import type { Level } from '../shared/bot';
import { CHARACTERS } from '../shared/characters';
import { Face } from './Face';
import { Local } from './Local';
import { Solo } from './Solo';

export function App() {
  const [mode, setMode] = useState<'dois' | Level | null>(null);

  if (mode === 'dois') return <Local />;
  if (mode) return <Solo level={mode} />;

  return (
    <main className="mx-auto max-w-sm p-6 text-center">
      <h1 className="text-4xl font-black">👀 Olho no Olho</h1>
      <p className="mt-2 opacity-80">Descubra o personagem secreto do rival antes que ele descubra o seu.</p>
      <div className="my-5 grid grid-cols-4 gap-2">
        {[2, 6, 9, 13].map((i) => <div key={i} className="rounded-lg bg-amber-100"><Face c={CHARACTERS[i]} /></div>)}
      </div>

      <button className="btn btn-main w-full" onClick={() => setMode('dois')}>Dois jogadores, um celular</button>
      <p className="mt-5 mb-2 text-sm opacity-70">Contra o computador</p>
      <div className="flex gap-2">
        <button className="btn flex-1" onClick={() => setMode('facil')}>Fácil</button>
        <button className="btn flex-1" onClick={() => setMode('dificil')}>Difícil</button>
      </div>
    </main>
  );
}
