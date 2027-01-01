import { useEffect, useRef, useState } from 'react';
import { GameProvider, useGame } from './lib/game';
import { sfx, unlockAudio } from './lib/audio';
import { keepScreenOn } from './lib/device';
import { Home } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { Prepare, Showcase } from './screens/Intro';
import { Turn } from './screens/Turn';
import { Review } from './screens/Review';
import { Finished } from './screens/Finished';
import { ConnectionBanner, Toasts } from './components/TopBar';
import { Confetti } from './components/Confetti';
import type { Character, RoomView } from '../../shared/protocol';

export default function App() {
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
    };
  }, []);
  return (
    <GameProvider>
      <ConnectionBanner />
      <Screens />
      <GameEffects />
      <HostAway />
      <Toasts />
    </GameProvider>
  );
}

function Screens() {
  const { state, session } = useGame();
  if (!session) return <Home />;
  if (!state) {
    return (
      <div className="grid h-full place-items-center">
        <div className="text-center">
          <div className="text-5xl anim-wobble">🎭</div>
          <p className="mt-2 font-display text-xl">Conectando à sala…</p>
        </div>
      </div>
    );
  }
  switch (state.phase) {
    case 'lobby':
      return <Lobby />;
    case 'prepare':
      return <Prepare />;
    case 'showcase':
      return <Showcase />;
    case 'review':
      return <Review />;
    case 'turn':
      return <Turn />;
    case 'finished':
      return <Finished />;
  }
}

interface Celebration {
  key: number;
  name: string;
  character: Character | null;
  self: boolean;
}

/** Efeitos de transição: sons, tela ligada e comemoração de acerto. */
function GameEffects() {
  const { state } = useGame();
  const prev = useRef<RoomView | null>(null);
  const [party, setParty] = useState<Celebration | null>(null);
  const [lookUp, setLookUp] = useState(0);

  useEffect(() => {
    void keepScreenOn(!!state && state.phase !== 'lobby');
  }, [state?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const p = prev.current;
    prev.current = state;
    if (!state || !p || p.code !== state.code) return;

    // alguém acabou de acertar
    for (const pl of state.players) {
      const before = p.players.find((x) => x.id === pl.id);
      if (pl.finished && before && !before.finished && state.matchNumber === p.matchNumber) {
        const self = pl.id === state.youId;
        setParty({ key: Date.now(), name: pl.name, self, character: self ? state.own : state.visible[pl.id] ?? null });
        sfx.success();
      }
    }
    if (state.phase === 'finished' && p.phase !== 'finished') setTimeout(() => sfx.victory(), 600);
    else if (state.turn && p.turn && state.turn.playerId !== p.turn.playerId) setTimeout(() => sfx.transition(), 700);
    else if (state.phase === 'turn' && p.phase === 'review') setTimeout(() => sfx.transition(), 300);
    else if (
      (state.phase === 'review' && p.phase === 'showcase') ||
      (p.swap?.playerId === state.youId && p.swap.stage === 'reveal' && !state.swap)
    ) {
      // fim da apresentação: sininho — todos podem tirar o celular da testa
      sfx.bell();
      setLookUp(Date.now());
    } else if (
      state.turn?.playerId === state.youId &&
      p.turn?.playerId === state.youId &&
      p.turn.stage === 'reveal' &&
      state.turn.stage === 'play'
    ) {
      // fim da revelação do meu turno: sininho
      sfx.bell();
      setLookUp(Date.now());
    }
    else if (state.phase === 'showcase' && p.phase === 'prepare') sfx.go();
  }, [state]);

  useEffect(() => {
    if (!lookUp) return;
    const t = setTimeout(() => setLookUp(0), 2200);
    return () => clearTimeout(t);
  }, [lookUp]);

  useEffect(() => {
    if (!party) return;
    const t = setTimeout(() => setParty(null), 3200);
    return () => clearTimeout(t);
  }, [party]);

  if (!party) {
    if (!lookUp) return null;
    return (
      <div data-testid="look-up" className="pointer-events-none fixed inset-x-0 top-1/3 z-[85] flex justify-center px-6">
        <div key={lookUp} className="anim-pop rounded-3xl bg-yellow px-6 py-4 text-center font-display text-3xl text-ink shadow-2xl">
          🔔 PODE OLHAR O CELULAR!
        </div>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/90 p-6" onClick={() => setParty(null)}>
      <Confetti count={50} />
      <div key={party.key} className="anim-pop text-center">
        <div className="text-7xl">🎉</div>
        <h2 className="font-display text-5xl leading-none text-yellow text-stroke">
          {party.self ? 'PARABÉNS! VOCÊ ACERTOU!' : `${party.name.toUpperCase()} ACERTOU!`}
        </h2>
        {party.character && (
          <p className="mt-3 text-xl font-bold">
            {party.self ? 'Você era' : 'Era'} <span className="font-display text-3xl text-cyan">{party.character.name}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function HostAway() {
  const { state } = useGame();
  if (!state || state.hostAwaySince === null || state.hostId === state.youId) return null;
  return (
    <div className="fixed inset-x-3 bottom-3 z-[90] rounded-2xl bg-panel2 px-4 py-2 text-center text-sm font-bold ring-1 ring-yellow/50">
      👑 O HOST desconectou — aguardando o retorno (a função passa para outro jogador em instantes).
    </div>
  );
}
