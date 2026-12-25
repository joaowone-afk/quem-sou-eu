import { useState } from 'react';
import { go } from '../App';
import { Wordmark } from '../components/MusicCard';
import { ResultFx } from '../components/ResultFx';
import { Button, Toast, Vinyl } from '../components/ui';
import { useRoom, useWakeLock } from '../lib/useRoom';
import type { JoinRole, LobbyView } from '../../shared/types';
import { DjScreen } from './DjScreen';
import { FinalScreen } from './FinalScreen';
import { HostScreen } from './HostScreen';
import { TeamScreen } from './TeamScreen';

export function RoomScreen({ code }: { code: string }) {
  const room = useRoom(code);
  useWakeLock();
  const { view, lobby, fatal, online, toast } = room;

  let body;
  if (fatal) {
    body = (
      <Center><h1 className="font-display text-2xl font-extrabold">{fatal}</h1>
        <Button onClick={() => location.reload()} tone="ghost">TENTAR DE NOVO</Button>
        <Button onClick={() => go('/')}>IR PARA O INÍCIO</Button></Center>
    );
  } else if (view) {
    body = view.phase === 'ended' ? <FinalScreen view={view} room={room} />
      : view.me === 'host' ? <HostScreen view={view} room={room} />
      : view.me === 'dj' ? <DjScreen view={view} room={room} />
      : <TeamScreen view={view} room={room} />;
  } else if (lobby) body = <Join lobby={lobby} onJoin={room.join} />;
  else body = <Center><Vinyl size={140} spin /><p className="text-haze">Conectando à sala {code}…</p></Center>;

  return (
    <>
      {body}
      {view && view.phase !== 'ended' && <ResultFx view={view} />}
      <Toast text={toast} />
      {!online && !fatal && (view || lobby) && (
        <div role="status" className="fixed inset-x-0 bottom-0 z-50 bg-gold py-2 text-center font-semibold text-night">Reconectando… seu progresso está salvo</div>
      )}
      {view?.paused && view.me !== 'host' && (
        <div className="fixed inset-0 z-40 grid place-content-center justify-items-center gap-6 bg-night/95 p-8 text-center">
          <Vinyl size={150} /><h1 className="font-display text-2xl font-extrabold">PARTIDA PAUSADA</h1><p className="text-haze">O host retoma quando estiver pronto.</p>
        </div>
      )}
    </>
  );
}

const Center = ({ children }: { children: React.ReactNode }) => (
  <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 p-6 text-center">{children}</main>
);

function Join({ lobby, onJoin }: { lobby: LobbyView; onJoin: (r: JoinRole, name: string) => void }) {
  const [name, setName] = useState('');
  const teams = [['team1', 1, 'volt'], ['team2', 2, 'magenta']] as const;
  const full = !lobby.free.team1 && !lobby.free.team2;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8 wide:max-w-3xl wide:gap-4 wide:py-4">
      <header className="flex items-center justify-between"><Wordmark /><span className="font-display font-bold tracking-widest">{lobby.code}</span></header>
      <div>
        <h1 className="font-display text-2xl font-extrabold">Escolha seu time</h1>
        <p className="mt-2 text-haze">{full ? 'Os dois times já estão ocupados. Se um deles é seu, peça ao host para liberar a vaga.' : 'Cada time joga em um único celular.'}</p>
      </div>
      {!full && (
        <div>
          <label htmlFor="tname" className="mb-2 block text-sm font-medium">Nome do time (opcional)</label>
          <input id="tname" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="h-14 w-full rounded-2xl border-2 border-groove bg-deck px-4 text-lg" />
        </div>
      )}
      <div className="space-y-4 wide:grid wide:grid-cols-2 wide:gap-4 wide:space-y-0">
        {teams.map(([role, id, tone]) => (
          <Button key={role} tone={tone} disabled={!lobby.free[role]} className="min-h-24 text-2xl" onClick={() => onJoin(role, name)}>
            TIME {id}{!lobby.free[role] && <span className="mt-1 block font-sans text-sm font-medium">Ocupado</span>}
          </Button>
        ))}
      </div>
      <div className="mt-auto rounded-3xl border border-groove bg-deck p-4">
        <h2 className="font-semibold">Tem um 4º celular ou tablet?</h2>
        <p className="mb-3 mt-1 text-sm text-haze">Ele pode ser o DJ: só lê os QR Codes e toca as músicas. Assim os times nunca saem do jogo.</p>
        <Button small tone="ghost" className="w-full" disabled={!lobby.free.dj} onClick={() => onJoin('dj', '')}>{lobby.free.dj ? 'Entrar como DJ' : 'DJ já conectado'}</Button>
      </div>
    </main>
  );
}
