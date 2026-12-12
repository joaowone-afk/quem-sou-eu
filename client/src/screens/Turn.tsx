import { useEffect, useState } from 'react';
import { BigNumber, Stage, fitSize } from '../components/Stage';
import { Button, Card, formatMs } from '../components/ui';
import { TopBar } from '../components/TopBar';
import { sfx, unlockAudio } from '../lib/audio';
import { useGame, useRoom } from '../lib/game';
import { useCountdown } from '../lib/useCountdown';
import { serverNow } from '../lib/clock';
import { vibrate } from '../lib/device';
import type { QuestionView } from '../../../shared/protocol';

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
  const { me } = useRoom();
  const { act, busy } = useGame();
  useEffect(() => vibrate([120, 60, 120]), []);
  return (
    <Stage tone="yellow">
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
  const ch = state.own;
  return (
    <Stage tone="light">
      <div className="absolute right-[3vmin] top-[3vmin] grid h-[16vmin] w-[16vmin] place-items-center rounded-full bg-black font-display text-[10vmin] leading-none text-white">
        <span key={secs} className="anim-pop">{secs}</span>
      </div>
      <div className="absolute left-[3vmin] top-[3vmin] text-[3.5vmin] font-black uppercase tracking-widest text-black/50">
        {state.categories.find((c) => c.id === ch?.category)?.name}
      </div>
      <div data-testid="reveal-name" className="px-[4vmin] text-center font-display uppercase leading-[0.95] text-black" style={{ fontSize: ch ? fitSize(ch.name, 26) : '10vmin' }}>
        {ch?.name ?? '…'}
      </div>
    </Stage>
  );
}

function MyPlay() {
  const { state, me } = useRoom();
  const { act, busy } = useGame();
  const [confirming, setConfirming] = useState(false);
  const t = state.turn!;
  const q = t.question;

  useEffect(() => {
    if (q) sfx.answer();
  }, [q?.answers.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-2xl flex-col gap-3 landscape:max-w-4xl">
      <TopBar />
      <div className="anim-pop rounded-3xl bg-gradient-to-r from-pink to-violet p-[3px] anim-pulse">
        <div className="rounded-[22px] bg-ink/80 px-4 py-2 text-center [@media(min-height:700px)]:py-3">
          <div className="font-display text-lg text-yellow">⭐ É A SUA VEZ ⭐</div>
          <div className="font-display text-3xl leading-tight [@media(min-height:700px)]:text-4xl">{me.name}</div>
          <div className="text-sm font-bold text-white/70">FAÇA UMA PERGUNTA! <TurnClock startedAt={t.startedAt} /></div>
        </div>
      </div>

      <Button size="lg" variant="violet" className="w-full !py-4 [@media(min-height:700px)]:!py-5" loading={busy['turn:ask']} onClick={() => act('turn:ask').then((r) => r.ok && sfx.question())}>
        🙋 QUAL A RESPOSTA PRA MINHA PERGUNTA?
      </Button>

      <AnswersBoard q={q} mode={state.settings.answerMode} />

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

/** Painel SIM / NÃO na tela do jogador da vez. */
function AnswersBoard({ q, mode }: { q: QuestionView | null; mode: 'majority' | 'individual' }) {
  if (!q) {
    return (
      <Card className="grid place-items-center py-6 text-center text-white/60">
        <div className="text-3xl">❓</div>
        <p className="font-bold">Faça sua pergunta em voz alta e toque no botão acima para os outros responderem.</p>
      </Card>
    );
  }
  const yes = q.answers.filter((a) => a.answer === 'yes').length;
  const no = q.answers.length - yes;
  const leader = yes === no ? null : yes > no ? 'yes' : 'no';
  return (
    <Card className="space-y-3" key={q.id}>
      <div className="flex items-center justify-between text-sm font-bold text-white/70">
        <span>Pergunta #{q.number}</span>
        <span data-testid="answer-count">
          {q.answers.length} de {q.expected} responderam
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3" data-testid="answers-board">
        <div className={`rounded-3xl p-3 text-center transition-all ${leader === 'yes' ? 'scale-105 bg-lime text-ink shadow-[0_0_30px_#3ddc84]' : 'bg-lime/20 text-lime'}`}>
          <div className="font-display text-4xl sm:text-5xl">SIM</div>
          <div className="font-display text-3xl tabular-nums">{yes}</div>
        </div>
        <div className={`rounded-3xl p-3 text-center transition-all ${leader === 'no' ? 'scale-105 bg-coral text-white shadow-[0_0_30px_#ff6b4a]' : 'bg-coral/20 text-coral'}`}>
          <div className="font-display text-4xl sm:text-5xl">NÃO</div>
          <div className="font-display text-3xl tabular-nums">{no}</div>
        </div>
      </div>
      {mode === 'majority' ? (
        q.answers.length > 0 && (
          <div className="text-center font-display text-2xl">
            {leader === null ? '🤷 EMPATE!' : leader === 'yes' ? '👍 A MAIORIA DISSE SIM' : '👎 A MAIORIA DISSE NÃO'}
          </div>
        )
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {q.answers.map((a) => (
            <li key={a.playerId} className={`truncate rounded-xl px-3 py-2 font-bold ${a.answer === 'yes' ? 'bg-lime/25' : 'bg-coral/25'}`}>
              {a.answer === 'yes' ? '👍' : '👎'} {a.name}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ============================================================ demais jogadores

function OthersTurn() {
  const { state, current, me } = useRoom();
  const { act } = useGame();
  const t = state.turn!;
  const q = t.question;
  const myAnswer = q?.answers.find((a) => a.playerId === state.youId)?.answer;
  const currentChar = current ? state.visible[current.id] : undefined;
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    setSent(null);
    if (q) {
      sfx.question();
      vibrate(80);
    }
  }, [q?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = async (a: 'yes' | 'no') => {
    if (!q) return;
    setSent(a);
    const r = await act('turn:answer', { questionId: q.id, answer: a });
    if (!r.ok) setSent(null);
  };
  const shown = myAnswer ?? (sent && q ? sent : null);

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-2xl flex-col gap-3">
      <TopBar />
      <Card className="text-center">
        <div className="text-sm font-bold text-white/60">TURNO {t.turnNumber} • VEZ DE</div>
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
        <Status emoji="👀" text={t.stage === 'countdown' ? `${current?.name} está colocando o celular na testa…` : `OLHE A TESTA DE ${current?.name?.toUpperCase()}!`} highlight={t.stage === 'reveal'} />
      )}
      {t.stage === 'play' &&
        (q ? (
          <div key={q.id} className="anim-pop space-y-3 rounded-3xl bg-panel p-4 ring-2 ring-violet">
            <div className="text-center">
              <div className="font-display text-2xl text-cyan">{current?.name} PERGUNTOU!</div>
              <div className="font-display text-3xl">QUAL A RESPOSTA?</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button size="xl" variant="lime" className={`!py-8 ${shown === 'yes' ? 'ring-4 ring-white' : shown ? 'opacity-50' : ''}`} onClick={() => answer('yes')}>
                👍 SIM
              </Button>
              <Button size="xl" variant="coral" className={`!py-8 ${shown === 'no' ? 'ring-4 ring-white' : shown ? 'opacity-50' : ''}`} onClick={() => answer('no')}>
                👎 NÃO
              </Button>
            </div>
            <p className="text-center text-sm font-bold text-white/70">
              {shown ? `Você respondeu ${shown === 'yes' ? 'SIM' : 'NÃO'} (toque para mudar)` : 'Toque para responder'} • {q.answers.length}/{q.expected} responderam
            </p>
          </div>
        ) : (
          <Status emoji="🤔" text={`Aguardando ${current?.name} fazer uma pergunta…`} />
        ))}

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
              {!p.connected && ' 📵'}
            </div>
          );
        })}
      </div>
    </div>
  );
}
