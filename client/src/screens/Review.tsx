import { useState } from 'react';
import { BigNumber, Stage } from '../components/Stage';
import { Button, Card } from '../components/ui';
import { TopBar } from '../components/TopBar';
import { sfx, unlockAudio } from '../lib/audio';
import { useGame, useRoom } from '../lib/game';
import { useCountdown } from '../lib/useCountdown';
import { ForeheadCard } from './Intro';

/**
 * Depois das conferências gerais: quem o grupo achar que não conhece o próprio personagem
 * toca TROCAR no próprio celular. O novo personagem aparece na testa dele; o HOST começa as perguntas.
 */
export function Review() {
  const { state } = useRoom();
  const swap = state.swap;
  if (swap?.playerId === state.youId) return swap.stage === 'countdown' ? <SwapCountdown /> : <SwapReveal />;
  return <ReviewBoard />;
}

function SwapCountdown() {
  const { state } = useRoom();
  const secs = useCountdown(state.swap!.stageEndsAt, () => sfx.countdown());
  return (
    <Stage>
      <div className="font-display text-[6vmin] text-cyan anim-rise">🔄 NOVO PERSONAGEM!</div>
      <div className="text-center font-display text-[10vmin] leading-none text-yellow text-stroke anim-pop">COLOQUE O CELULAR NA TESTA!</div>
      <BigNumber value={secs} className="mt-[3vmin] text-[36vmin] text-cyan" />
    </Stage>
  );
}

function SwapReveal() {
  const { state } = useRoom();
  const secs = useCountdown(state.swap!.stageEndsAt, () => sfx.revealTick());
  return <ForeheadCard character={state.own} secs={secs} categories={state.categories} testId="swap-name" />;
}

function ReviewBoard() {
  const { state, me, isHost } = useRoom();
  const { act, busy } = useGame();
  const [confirming, setConfirming] = useState(false);
  const swap = state.swap;
  const swapper = swap ? state.players.find((p) => p.id === swap.playerId) : undefined;

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-2xl flex-col gap-3 landscape:max-w-4xl">
      <TopBar />
      <Card className="text-center">
        <div className="text-5xl">🤔</div>
        <h1 className="mt-1 font-display text-3xl leading-tight text-yellow">VOCÊ CONHECE SEU PERSONAGEM?</h1>
        <p className="mt-1 text-sm font-bold text-white/70">
          Se o grupo achar que você não conhece quem está na sua testa, toque em TROCAR. Um novo personagem aparece na sua testa para os outros lerem.
        </p>
      </Card>

      {swap && swapper && (
        <div
          className={`anim-rise grid place-items-center rounded-3xl p-5 text-center ${swap.stage === 'reveal' ? 'bg-yellow text-ink' : 'bg-panel'}`}
        >
          <div className="text-5xl anim-wobble">👀</div>
          <p className="mt-2 font-display text-2xl">
            {swap.stage === 'reveal'
              ? `OLHE A TESTA DE ${swapper.name.toUpperCase()}!`
              : `${swapper.name} trocou de personagem e está colocando o celular na testa…`}
          </p>
        </div>
      )}

      <Button
        size="xl"
        variant="cyan"
        data-testid="swap-btn"
        disabled={!!swap}
        loading={busy['review:swap']}
        onClick={() => setConfirming(true)}
      >
        🔄 TROCAR MEU PERSONAGEM
      </Button>
      {me.swaps > 0 && (
        <p className="text-center text-sm font-bold text-white/60">
          Você já trocou {me.swaps === 1 ? '1 vez' : `${me.swaps} vezes`}.
        </p>
      )}

      <div className="rounded-2xl bg-white/5 p-3">
        <div className="mb-1 text-xs font-bold text-white/50">JOGADORES</div>
        <div className="flex flex-wrap gap-2">
          {state.players.map((p) => (
            <span key={p.id} className="rounded-2xl bg-white/5 px-3 py-1.5 text-sm font-bold text-white/80">
              {p.name}
              {p.swaps > 0 && <span className="ml-1 text-cyan">🔄{p.swaps > 1 ? `×${p.swaps}` : ''}</span>}
              {!p.connected && ' 📵'}
            </span>
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 mt-auto bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        {isHost ? (
          <Button size="lg" variant="yellow" className="w-full" disabled={!!swap} loading={busy['host:beginTurns']} onClick={() => act('host:beginTurns')}>
            ▶ COMEÇAR AS PERGUNTAS
          </Button>
        ) : (
          <p className="text-center font-bold text-white/60">⏳ Aguardando o HOST começar as perguntas…</p>
        )}
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6">
          <div className="anim-pop w-full max-w-sm rounded-3xl bg-panel p-6 text-center ring-2 ring-cyan">
            <div className="text-5xl">🔄</div>
            <h2 className="mt-2 font-display text-3xl text-cyan">TROCAR SEU PERSONAGEM?</h2>
            <p className="mt-1 text-sm text-white/70">Depois de confirmar, coloque o celular na testa: o novo personagem aparece por 5 segundos.</p>
            <div className="mt-5 grid gap-3">
              <Button
                size="lg"
                variant="cyan"
                loading={busy['review:swap']}
                onClick={async () => {
                  unlockAudio();
                  await act('review:swap');
                  setConfirming(false);
                }}
              >
                ✅ SIM, TROCAR
              </Button>
              <Button size="md" variant="ghost" onClick={() => setConfirming(false)}>
                VOLTAR
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
