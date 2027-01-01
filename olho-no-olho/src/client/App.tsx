import { useState, type FormEvent } from 'react';
import type { Level } from '../shared/bot';
import { CHARACTERS } from '../shared/characters';
import { Face } from './Face';
import { Online } from './Online';
import { Solo } from './Solo';

const roomFromUrl = () => new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? null;

export function App() {
  const [room, setRoom] = useState(roomFromUrl);
  const [solo, setSolo] = useState<Level | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const enter = (c: string) => { history.replaceState(null, '', `/?sala=${c}`); setRoom(c); };
  const create = async () => {
    try {
      const res = await fetch('/api/rooms', { method: 'POST' });
      if (!res.ok) throw new Error();
      enter(((await res.json()) as { code: string }).code);
    } catch {
      setError('Não foi possível criar a sala. Tente de novo.');
    }
  };
  const join = (e: FormEvent) => { e.preventDefault(); if (code.length === 5) enter(code); };

  if (room) return <Online code={room} />;
  if (solo) return <Solo level={solo} />;

  return (
    <main className="mx-auto max-w-sm p-6 text-center">
      <h1 className="text-4xl font-black">👀 Olho no Olho</h1>
      <p className="mt-2 opacity-80">Descubra o personagem secreto do rival antes que ele descubra o seu.</p>
      <div className="my-5 grid grid-cols-4 gap-2">
        {[2, 6, 9, 13].map((i) => <div key={i} className="rounded-lg bg-amber-100"><Face c={CHARACTERS[i]} /></div>)}
      </div>

      <button className="btn btn-main w-full" onClick={create}>Jogar com um amigo</button>
      <form onSubmit={join} className="mt-2 flex gap-2">
        <input
          aria-label="Código da sala"
          className="min-w-0 flex-1 rounded-xl bg-white px-3 text-center font-bold tracking-widest text-slate-900 uppercase"
          placeholder="CÓDIGO"
          maxLength={5}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().trim())}
        />
        <button className="btn" disabled={code.length !== 5}>Entrar</button>
      </form>
      <p className="mt-5 mb-2 text-sm opacity-70">Contra o computador</p>
      <div className="flex gap-2">
        <button className="btn flex-1" onClick={() => setSolo('facil')}>Fácil</button>
        <button className="btn flex-1" onClick={() => setSolo('dificil')}>Difícil</button>
      </div>
      {error && <p role="alert" className="mt-3 text-rose-300">{error}</p>}
    </main>
  );
}
