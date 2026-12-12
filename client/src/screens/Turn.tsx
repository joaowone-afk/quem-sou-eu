import { useEffect, useState } from 'react';
import { BigNumber, Stage } from '../components/Stage';
import { Button, Card, formatMs } from '../components/ui';
import { TopBar } from '../components/TopBar';
import { sfx, unlockAudio } from '../lib/audio';
import { useGame, useRoom } from '../lib/game';
import { useCountdown } from '../lib/useCountdown';
import { serverNow } from '../lib/clock';
import { vibrate } from '../lib/device';
import { ForeheadCard } from './Intro';
import type { LastAnswer } from '../../../shared/protocol';

export function Turn() {
  const { isMyTurn } = useRoom();
  return isMyTurn ? <MyTurn /> : <OthersTurn />;
}

// ============================================================ jogador da vez

function MyTurn() {
  const { state } = useRoom();
  const stage = state.turn!.stage;
  if (stage === 'intro') return <MyIntro />;
  if (stage === 'countdown') return <ForeheadCountdown />;
  if (stage === 'reveal') return <Reveal />;
  return <MyPlay />;
}

function MyIntro() {
  const { me, state } = useRoom();
  const { act, busy } = useGame();
  useEffect(() => vibrate([120, 60, 120]), []);
  return (
    <Stage tone="yellow">
      <LastAnswerPill last={state.lastAnswer} youId={state.youId} className="absolute top-[3vmin]" />
      <div className="font-display text-[6vmin] leading-none anim-rise">{me.name},</div>
      <div className="font-display text-[17vmin] leading-none text-pink text-stroke anim-pop">É A SUA VEZ!</div>
      <div className="my-[3vmin] font-display text-[6vmin]">📱 COLOQUE O CELULAR NA TESTA!</div>
      <Button
        size="xl"
        variant="violet"
        className="anim-pulse !px-[8vmin] !py-[3vmin] !text-[7vmin]"
        loading={busy['turn:reveal']}
        onClick={() => {
          unlockAudio();
          void act('turn:reveal');
        }}
      >
        👁️ REVELAR
      </Button>
      <p className="mt-[2vmin] text-[3.2vmin] font-bold text-ink/70">Após 5 segundos seu personagem aparece na tela por 5 segundos para os outros verem.</p>
    </Stage>
  );
}

function ForeheadCountdown() {
  const { state } = useRoom();
  const secs = useCountdown(state.turn!.stageEndsAt, () => sfx.countdown());
  return (
    <Stage>
      <div className="text-center font-display text-[10vmin] leading-none text-yellow text-stroke anim-pop">COLOQUE O CELULAR NA TESTA!</div>
      <BigNumber value={secs} className="mt-[3vmin] text-[40vmin] text-cyan" />
    </Stage>
  );
}

/** Revelação: 5 s, alto contraste, apenas neste aparelho. */
function Reveal() {
  const { state } = useRoom();
  const secs = useCountdown(state.turn!.stageEndsAt, () => sfx.revealTick());
  return <ForeheadCard character={state.own} secs={secs} categories={state.categories} testId="reveal-name" />;
}

/** O jogador pergunta em voz alta, os amigos respondem, e ele marca a resposta → vez do próximo. */
function MyPlay() {
  const { state, me } = useRoom();
  const { act, busy } = useGame();
  const [confirming, setConfirming] = useState(false);
  const t = state.turn!;
  const sending = busy['turn:answer'];

  // Da 2ª rodada em diante a vez começa direto aqui: avisa com vibração
  useEffect(() => {
    if (t.round > 1) vibrate([120, 60, 120]);
  }, [t.turnNumber]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-2xl flex-col gap-3 landscape:max-w-4xl">
      <TopBar />
      <div className="anim-pop rounded-3xl bg-gradient-to-r from-pink to-violet p-[3px]">
        <div className="rounded-[22px] bg-ink/80 px-4 py-2 text-center [@media(min-height:700px)]:py-3">
          <div className="font-display text-lg text-yellow">⭐ É A SUA VEZ • RODADA {t.round} ⭐</div>
          <div className="font-display text-3xl leading-tight [@media(min-height:700px)]:text-4xl">{me.name}</div>
          <div className="text-sm font-bold text-white/70">
            FAÇA UMA PERGUNTA EM VOZ ALTA! <TurnClock startedAt={t.startedAt} />
          </div>
        </div>
      </div>

      <div className="text-center font-display text-2xl">QUAL FOI A RESPOSTA?</div>
      <div className="grid grid-cols-2 gap-3" data-testid="answer-buttons">
        <Button size="xl" variant="lime" className="!py-10 !text-4xl" loading={sending} onClick={() => act('turn:answer', { answer: 'yes' })}>
          👍 SIM
        </Button>
        <Button size="xl" variant="coral" className="!py-10 !text-4xl" loading={sending} onClick={() => act('turn:answer', { answer: 'no' })}>
          👎 NÃO
        </Button>
      </div>
      <p className="text-center text-sm font-bold text-white/60">Depois da resposta, a vez passa para o próximo jogador.</p>
      {t.round > 1 && (
        <p data-testid="check-hint" className="rounded-2xl bg-cyan/15 px-3 py-2 text-center text-sm font-bold text-cyan">
          Esqueceu seu personagem? Toque em CONFERIR e coloque o celular na testa.
        </p>
      )}

      <div className="sticky bottom-0 z-20 -mx-4 mt-auto grid grid-cols-2 gap-3 bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <Button size="lg" variant="cyan" loading={busy['turn:check']} onClick={() => { unlockAudio(); void act('turn:check'); }}>
          👁️ CONFERIR
        </Button>
        <Button size="lg" variant="yellow" onClick={() => setConfirming(true)}>
          🎉 ACERTEI!
        </Button>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6">
          <div className="anim-pop w-full max-w-sm rounded-3xl bg-panel p-6 text-center ring-2 ring-yellow">
            <div className="text-5xl">🤔</div>
            <h2 className="mt-2 font-display text-3xl text-yellow">VOCÊ DESCOBRIU QUEM É?</h2>
            <p className="mt-1 text-sm text-white/70">Fale em voz alta — os outros confirmam se está certo!</p>
            <div className="mt-5 grid gap-3">
              <Button
                size="lg"
                variant="lime"
                loading={busy['turn:guessed']}
                onClick={async () => {
                  const r = await act('turn:guessed');
                  if (r.ok) setConfirming(false);
                }}
              >
                ✅ SIM, ACERTEI!
              </Button>
              <Button size="md" variant="ghost" onClick={() => setConfirming(false)}>
                VOLTAR AO JOGO
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TurnClock({ startedAt }: { startedAt: number }) {
  const [, force] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(iv);
  }, []);
  return <span className="ml-1 tabular-nums text-white/50">⏱ {formatMs(serverNow() - startedAt)}</span>;
}

/** Mostra a resposta registrada na vez anterior. */
function LastAnswerPill({ last, youId, className = '' }: { last: LastAnswer | null; youId: string; className?: string }) {
  if (!last) return null;
  const yes = last.answer === 'yes';
  return (
    <div data-testid="last-answer" className={`anim-rise rounded-full px-4 py-1.5 text-center font-bold ${yes ? 'bg-lime text-ink' : 'bg-coral text-white'} ${className}`}>
      {last.playerId === youId ? 'Sua última resposta' : `${last.name} recebeu`}: {yes ? '👍 SIM' : '👎 NÃO'}
    </div>
  );
}

// ============================================================ demais jogadores

function OthersTurn() {
  const { state, current, me } = useRoom();
  const t = state.turn!;
  const currentChar = current ? state.visible[current.id] : undefined;

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-2xl flex-col gap-3">
      <TopBar />
      <LastAnswerPill last={state.lastAnswer} youId={state.youId} />
      <Card className="text-center">
        <div className="text-sm font-bold text-white/60">VEZ DE • RODADA {t.round}</div>
        <div className="font-display text-4xl leading-tight text-yellow">{current?.name}</div>
        {currentChar && (
          <div className="mt-2 rounded-2xl bg-white px-3 py-2 text-ink">
            <div className="text-xs font-black uppercase tracking-widest text-ink/50">o personagem é</div>
            <div className="font-display text-3xl leading-tight" data-testid="current-character">
              {currentChar.name}
            </div>
          </div>
        )}
      </Card>

      {t.stage === 'intro' && <Status emoji="⏳" text={`${current?.name} está se preparando para revelar…`} />}
      {(t.stage === 'countdown' || t.stage === 'reveal') && (
        <Status
          emoji="👀"
          text={t.stage === 'countdown' ? `${current?.name} está colocando o celular na testa…` : `OLHE A TESTA DE ${current?.name?.toUpperCase()}!`}
          highlight={t.stage === 'reveal'}
        />
      )}
      {t.stage === 'play' && (
        <Status emoji="🗣️" text={`${current?.name} vai fazer uma pergunta — respondam em voz alta: SIM ou NÃO!`} />
      )}

      {me.finished && state.own && (
        <div className="rounded-2xl bg-lime/20 px-4 py-2 text-center font-bold text-lime">✅ Você acertou! Você era {state.own.name}</div>
      )}

      <OrderStrip />
    </div>
  );
}

function Status({ emoji, text, highlight }: { emoji: string; text: string; highlight?: boolean }) {
  return (
    <div className={`anim-rise grid place-items-center rounded-3xl p-6 text-center ${highlight ? 'bg-yellow text-ink' : 'bg-panel'}`}>
      <div className="text-5xl anim-wobble">{emoji}</div>
      <p className="mt-2 font-display text-2xl">{text}</p>
    </div>
  );
}

export function OrderStrip() {
  const { state } = useRoom();
  return (
    <div className="mt-auto">
      <div className="mb-1 text-xs font-bold text-white/50">ORDEM DA PARTIDA</div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {state.players.map((p, i) => {
          const isCur = state.turn?.playerId === p.id;
          return (
            <div
              key={p.id}
              className={`shrink-0 rounded-2xl px-3 py-2 text-sm font-bold ${isCur ? 'bg-yellow text-ink' : p.finished ? 'bg-lime/20 text-lime' : 'bg-white/5 text-white/70'}`}
            >
              {p.finished ? '✅' : isCur ? '▶' : `${i + 1}.`} {p.name}
              {!p.finished && p.questions > 0 && <span className="ml-1 opacity-60">({p.questions}❓)</span>}
              {!p.connected && ' 📵'}
            </div>
          );
        })}
      </div>
    </div>
  );
}
