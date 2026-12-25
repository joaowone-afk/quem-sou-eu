import type { GameView } from '../../shared/types';
import { PlayStage } from '../components/PlayStage';
import { Scanner } from '../components/Scanner';
import { SpotifySetup } from '../components/SpotifySetup';
import { Wordmark } from '../components/MusicCard';
import { Vinyl } from '../components/ui';
import { sfx } from '../lib/sfx';
import type { RoomConn } from '../lib/useRoom';

export function DjScreen({ view, room }: { view: GameView; room: RoomConn }) {
  const r = view.round;
  const team = r && view.teams[r.team - 1].name;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-6">
      <header className="flex items-center justify-between"><Wordmark /><span className="font-display text-sm font-bold">DJ</span></header>
      {view.phase === 'scan' && !view.paused ? (<>
        <h1 className="font-display text-xl font-extrabold">Escaneie a carta de {team}</h1>
        <Scanner hint="Aponte para o QR Code na tela do host" onRead={async (text) => { if (await room.act({ a: 'scan', text })) sfx.scan(); }} />
      </>) : view.phase === 'listen' && r ? <PlayStage round={r} room={room} isDj /> : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <Vinyl size={200} />
          <h1 className="font-display text-xl font-extrabold">{view.phase === 'lobby' ? 'Você é o DJ' : 'Pause a música'}</h1>
          <p className="text-haze">{view.phase === 'lobby' ? 'Quando a partida começar, a câmera abre sozinha a cada rodada.' : 'A câmera abre sozinha na próxima rodada.'}</p>
          {view.phase === 'lobby' && <SpotifySetup />}
        </div>
      )}
    </main>
  );
}
