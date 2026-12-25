import { useState } from 'react';
import { go } from '../App';
import { Scanner } from '../components/Scanner';
import { Wordmark } from '../components/MusicCard';
import { Button, Sheet, Vinyl } from '../components/ui';
import { deviceId, setToken } from '../lib/session';

export function Home() {
  const [entering, setEntering] = useState(false);
  const [scan, setScan] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/rooms', { method: 'POST', body: JSON.stringify({ hostId: deviceId() }) });
      if (!res.ok) throw new Error();
      const { code, token } = await res.json();
      setToken(code, token);
      go(`/j/${code}`);
    } catch { setError('Não foi possível criar a sala. Verifique a internet e tente de novo.'); setBusy(false); }
  };
  const enter = async (raw: string) => {
    const c = raw.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) return setError('O código tem 6 letras e números.');
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/rooms/${c}`);
      if (res.ok) return go(`/j/${c}`);
      setError('Não existe sala com esse código. Confira na tela do host.');
    } catch { setError('Sem conexão com o servidor.'); }
    setBusy(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between gap-8 overflow-hidden px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-10">
      <div className="relative">
        <div className="absolute -right-28 -top-4"><Vinyl size={310} spin /></div>
        <div className="relative pt-64 text-left">
          <h1><Wordmark big /></h1>
          <p className="mt-4 text-lg text-haze">Ouça 10 segundos, monte a linha do tempo e roube as cartas do adversário.</p>
        </div>
      </div>
      <div className="space-y-4">
        {error && <p role="alert" className="rounded-2xl bg-white px-4 py-3 font-semibold text-night">{error}</p>}
        <Button disabled={busy} onClick={create}>CRIAR PARTIDA</Button>
        {!entering ? <Button tone="ghost" onClick={() => setEntering(true)}>ENTRAR EM PARTIDA</Button> : (
          <form className="space-y-3 rounded-3xl border border-groove bg-deck p-4" onSubmit={(e) => { e.preventDefault(); void enter(code); }}>
            <label className="block text-sm font-medium" htmlFor="code">Código da sala</label>
            <input id="code" autoFocus value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
              className="h-16 w-full rounded-2xl border-2 border-groove bg-night text-center font-display text-2xl font-bold tracking-[.25em]" />
            <Button type="submit" tone="volt" disabled={busy || code.length < 6}>ENTRAR</Button>
            <Button tone="ghost" onClick={() => setScan(true)}>LER QR CODE DA SALA</Button>
          </form>
        )}
        <p className="text-center text-sm text-haze">Um celular é o host, um é o TIME 1 e um é o TIME 2.</p>
      </div>
      {scan && (
        <Sheet title="Ler QR Code da sala" onClose={() => setScan(false)}>
          <Scanner hint="Aponte para o QR Code na tela do host" onRead={(t) => {
            const m = /\/j\/([A-Z0-9]{6})\/?$/i.exec(t);
            if (m) { setScan(false); void enter(m[1]); }
          }} />
        </Sheet>
      )}
    </main>
  );
}
