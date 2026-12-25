import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TARGET_CARDS, type GameView, type JoinRole, type RoundView } from '../../shared/types';
import { MusicCard, Wordmark } from '../components/MusicCard';
import { Timeline, slotLabel } from '../components/Timeline';
import { Button, Coins, ConfirmButton, Dot, Panel, QR, Ring, Sheet, teamText } from '../components/ui';
import { sfx } from '../lib/sfx';
import { useNow, type RoomConn } from '../lib/useRoom';

export function HostScreen({ view, room }: { view: GameView; room: RoomConn }) {
  const [menu, setMenu] = useState(false);
  const lobby = view.phase === 'lobby';
  const { act, busy } = room;
  const r = view.round;

  const betOn = !!r?.bet && !r.result;
  const wasBet = useRef(betOn);
  useEffect(() => { if (betOn && !wasBet.current) sfx.bet(); wasBet.current = betOn; }, [betOn]);

  return (
    <main className="mx-auto min-h-dvh max-w-md space-y-3 px-4 pb-32 pt-[max(.75rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between gap-2">
        <Wordmark />
        {!lobby && (
          <div className="flex gap-2">
            <Button small tone={view.paused ? 'hit' : 'ghost'} disabled={busy} onClick={() => act({ a: view.paused ? 'resume' : 'pause' })}>{view.paused ? 'Retomar' : 'Pausar'}</Button>
            <Button small tone="ghost" onClick={() => setMenu(true)}>Sala</Button>
          </div>
        )}
      </header>

      {lobby ? <RoomPanel view={view} room={room} /> : (<>
        {view.paused && <p className="rounded-2xl bg-gold px-4 py-3 text-center font-semibold text-night">Partida pausada</p>}
        {view.teams.some((t) => !t.connected) && (
          <p className="rounded-2xl border border-gold px-4 py-2 text-center text-sm text-gold">
            {view.teams.filter((t) => !t.connected).map((t) => t.name).join(' e ')} fora do ar. {view.phase === 'listen' ? 'Pode ser o Spotify aberto.' : 'A reconexão é automática.'}
          </p>
        )}
        <Stage view={view} room={room} />
        {view.teams.map((t) => (
          <Panel key={t.id} className="!p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className={`flex min-w-0 items-center gap-2 font-display text-sm font-bold ${teamText(t.id)}`}><Dot on={t.connected} /><span className="truncate">{t.name}</span></h2>
              <div className="flex shrink-0 items-center gap-3 text-sm font-semibold"><span>{t.timeline.length}/{TARGET_CARDS} cartas</span><Coins n={t.coins} /></div>
            </div>
            <Timeline compact cards={t.timeline} team={t.id} slot={r?.team === t.id && !r.result ? r.slot : null} highlight={view.phase === 'reveal' ? r?.card?.id : null} />
          </Panel>
        ))}
        <History view={view} />
      </>)}

      {view.phase !== 'place' && view.phase !== 'review' && <BottomBar><Primary view={view} room={room} /></BottomBar>}

      {menu && (
        <Sheet title={`Sala ${view.code}`} onClose={() => setMenu(false)}>
          <RoomPanel view={view} room={room} />
          <div className="mt-4"><ConfirmButton tone="ghost" ask="TOQUE DE NOVO PARA ENCERRAR" onConfirm={() => act({ a: 'end' })}>ENCERRAR PARTIDA</ConfirmButton></div>
        </Sheet>
      )}
    </main>
  );
}

function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-night via-night/95 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
      <div className="mx-auto max-w-md rounded-2xl bg-night">{children}</div>
    </div>
  );
}

/** A ação principal do momento, sempre no mesmo lugar. */
function Primary({ view, room }: { view: GameView; room: RoomConn }) {
  const { act, busy, offset } = room;
  const r = view.round;
  const off = busy || view.paused;
  const now = useNow(offset, view.phase === 'listen' && !view.paused);
  switch (view.phase) {
    case 'lobby': {
      const ok = view.teams.every((t) => t.claimed && t.connected);
      return <Button disabled={!ok || busy} onClick={() => act({ a: 'start' })}>{ok ? 'INICIAR PARTIDA' : 'AGUARDANDO OS TIMES'}</Button>;
    }
    case 'ready': return <Button disabled={off} onClick={() => act({ a: 'round' })}>INICIAR RODADA</Button>;
    case 'scan': return <Button tone="ghost" className="!bg-deck" disabled={off} onClick={() => act({ a: 'skipScan' })}>LIBERAR SEM QR CODE</Button>;
    case 'listen': return <Button tone="ghost" className="!bg-deck" disabled={off || now < r!.listenEndsAt} onClick={() => act({ a: 'listenDone' })}>AVANÇAR PARA A JOGADA</Button>;
    case 'reveal': return view.winner !== null
      ? <Button tone="gold" disabled={off} onClick={() => act({ a: 'round' })}>VER RESULTADO FINAL</Button>
      : <Button disabled={off} onClick={() => act({ a: 'round' })}>PRÓXIMA RODADA</Button>;
    default: return null;
  }
}

function Stage({ view, room }: { view: GameView; room: RoomConn }) {
  const r = view.round;
  if (!r) return <Panel className="py-8 text-center"><h1 className="font-display text-xl font-extrabold">Tudo pronto!</h1><p className="mt-2 text-haze">Inicie a rodada para sortear a primeira carta.</p></Panel>;
  const team = view.teams[r.team - 1];
  return (
    <Panel className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h1 className="font-display text-lg font-extrabold">Vez de <span className={teamText(r.team)}>{team.name}</span></h1>
        <span className="shrink-0 text-sm text-haze">Rodada {r.n}</span>
      </div>
      <AnimatePresence>
        {r.bet && !r.result && (
          <motion.p initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} data-testid="bet-banner" className="rounded-2xl bg-gold px-4 py-3 text-center font-display text-sm font-extrabold text-night">
            APOSTA ATIVA: {view.teams[2 - r.team].name} quer roubar
          </motion.p>
        )}
      </AnimatePresence>
      <CardStage key={`${r.n}-${r.card?.id}`} view={view} r={r} room={room} />
    </Panel>
  );
}

function CardStage({ view, r, room }: { view: GameView; r: RoundView; room: RoomConn }) {
  const { act, busy, offset } = room;
  const [peek, setPeek] = useState(false);
  const revealed = !!r.result;
  const team = view.teams[r.team - 1];
  const now = useNow(offset, view.phase === 'listen' && !view.paused);
  const left = r.listenEndsAt - now;
  const over = view.phase === 'listen' && left <= 0;
  const beeped = useRef(over);
  useEffect(() => { if (over && !beeped.current) sfx.timeUp(); beeped.current = over; }, [over]);

  return (<>
    {/* O QR some depois da leitura, para ninguém escanear e colar. */}
    {view.phase === 'listen' && !peek ? (
      <div className="flex flex-col items-center gap-3 text-center">
        <Ring size={180} progress={Math.min(1, left / 10_000)}>{Math.max(0, Math.min(10, Math.ceil(left / 1000)))}</Ring>
        <p className="font-semibold" role="status">{now < r.listenStartsAt ? 'QR lido. Abrindo o Spotify…' : over ? 'Tempo! Peça para pausar a música.' : 'Tocando'}</p>
      </div>
    ) : <MusicCard url={view.phase === 'scan' ? r.track?.url : null} number={r.cardNumber} card={r.card} flipped={revealed || peek} width={view.phase === 'scan' || revealed || peek ? 250 : 96} />}

    {view.phase === 'scan' && <p className="text-center text-haze">Mostre a carta para {r.scanner === 'dj' ? 'o DJ' : team.name} escanear.</p>}
    {r.playIssue && view.phase === 'listen' && <p className="rounded-2xl bg-white px-4 py-3 text-center font-semibold text-night">O Spotify não tocou. Toque neste aparelho ou troque a carta.</p>}

    {!revealed && (
      <div className="flex flex-wrap justify-center gap-2">
        <Button small tone="ghost" onClick={() => setPeek(!peek)}>{peek ? 'Esconder verso' : 'Espiar verso'}</Button>
        {r.track && view.phase !== 'review' && <a href={r.track.url} target="_blank" rel="noreferrer" className="grid min-h-11 place-items-center rounded-2xl border border-white/20 bg-white/8 px-4 text-sm font-semibold">Tocar aqui</a>}
        {view.phase === 'listen' && <Button small tone="ghost" disabled={busy || view.paused || r.replaysLeft < 1} onClick={() => act({ a: 'replay' })}>Repetir ({r.replaysLeft})</Button>}
        {view.phase !== 'review' && <ConfirmButton small tone="ghost" ask="Confirmar troca" disabled={busy || view.paused} onConfirm={() => act({ a: 'swapCard' })}>Trocar carta</ConfirmButton>}
      </div>
    )}
    {peek && !revealed && <p className="text-center text-sm text-gold">Só você deve ver o verso.</p>}

    {view.phase === 'place' && (
      <p className="text-center" role="status">{r.slot === null ? `${team.name} está escolhendo a posição.` : `Posição provisória: ${slotLabel(team.timeline, r.slot)}.`}</p>
    )}
    {view.phase === 'review' && <p className="text-center font-semibold">Posição confirmada: {slotLabel(team.timeline, r.slot!)}</p>}
    {(view.phase === 'place' || view.phase === 'review') && <Judge view={view} r={r} room={room} />}
    {view.phase === 'review' && (
      <BottomBar><Button tone="magenta" disabled={busy || view.paused || r.judged === null} onClick={() => act({ a: 'reveal' })}>{r.judged === null ? 'MARQUE ACERTOU OU ERROU' : 'REVELAR CARTA'}</Button></BottomBar>
    )}
    {revealed && <Result view={view} r={r} />}
  </>);
}

/** O time fala em voz alta; o host confere e decide. A posição é validada pelo servidor. */
function Judge({ view, r, room }: { view: GameView; r: RoundView; room: RoomConn }) {
  const [show, setShow] = useState(false);
  const team = view.teams[r.team - 1];
  const off = room.busy || view.paused;
  return (
    <div className="space-y-3 rounded-2xl border border-groove p-3">
      <p className="text-center font-semibold">{team.name} falou a música e o artista certos?</p>
      <button type="button" onClick={() => setShow(!show)} aria-expanded={show} className="min-h-14 w-full rounded-xl bg-night px-3 py-2 text-center">
        {show ? <><span className="block font-semibold">{r.card!.title}</span><span className="block text-sm text-haze">{r.card!.artist}</span></> : <span className="text-sm text-haze">Toque para ver a resposta (só você)</span>}
      </button>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Música e artista">
        <Button tone={r.judged === true ? 'hit' : 'ghost'} aria-pressed={r.judged === true} disabled={off} onClick={() => room.act({ a: 'judge', ok: true })}>ACERTOU<span className="block font-sans text-sm font-medium">+1 moeda</span></Button>
        <Button tone={r.judged === false ? 'miss' : 'ghost'} aria-pressed={r.judged === false} disabled={off} onClick={() => room.act({ a: 'judge', ok: false })}>ERROU<span className="block font-sans text-sm font-medium">sem moeda</span></Button>
      </div>
    </div>
  );
}

function Result({ view, r }: { view: GameView; r: RoundView }) {
  const res = r.result!;
  const name = (id: number) => view.teams[id - 1].name;
  return (
    <div className="space-y-1 text-center" data-testid="outcome">
      <p className="font-display font-extrabold">{res.outcome === 'kept' ? `${name(r.team)} acertou a posição` : res.outcome === 'stolen' ? `${name(res.cardTo!)} roubou a carta` : `${name(r.team)} errou: carta descartada`}</p>
      <p className={res.coin ? 'text-gold' : 'text-haze'}>{res.coin ? `Música e artista certos: +1 moeda para ${name(r.team)}` : 'Música e artista: sem moeda'}</p>
      {res.bet && <p className="text-gold">{res.correct ? 'Aposta perdida' : 'Aposta vencedora'}: 1 moeda consumida</p>}
    </div>
  );
}

function History({ view }: { view: GameView }) {
  return (
    <Panel className="!p-3">
      <h2 className="mb-2 font-display text-sm font-bold">Histórico</h2>
      {!view.history.length ? <p className="text-sm text-haze">As rodadas aparecem aqui.</p> : (
        <ol className="max-h-64 space-y-2 overflow-y-auto">
          {[...view.history].reverse().map((h) => (
            <li key={h.n} className="flex items-center gap-3 text-sm">
              <span className="w-5 shrink-0 text-right tabular-nums text-haze">{h.n}</span>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{h.card.title}, {h.card.year}</p><p className="truncate text-haze">{h.card.artist}</p></div>
              <div className="shrink-0 text-right"><p className={teamText(h.cardTo ?? h.team)}>{h.outcome === 'kept' ? `${view.teams[h.team - 1].name} acertou` : h.outcome === 'stolen' ? `${view.teams[h.cardTo! - 1].name} roubou` : `${view.teams[h.team - 1].name} errou`}</p>{h.coin && <p className="text-gold">+1 moeda</p>}</div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function RoomPanel({ view, room }: { view: GameView; room: RoomConn }) {
  const link = `${location.origin}/j/${view.code}`;
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Vira o Disco', url: link });
      else { await navigator.clipboard.writeText(link); setCopied(true); }
    } catch { /* cancelado */ }
  };
  const seats: { role: JoinRole; name: string; claimed: boolean; connected: boolean; tone: string }[] = [
    ...view.teams.map((t) => ({ role: `team${t.id}` as JoinRole, name: t.name, claimed: t.claimed, connected: t.connected, tone: teamText(t.id) })),
    { role: 'dj', name: 'DJ (opcional)', ...view.dj, tone: '' },
  ];
  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-72 rounded-3xl bg-white p-3"><QR text={link} label="QR Code para entrar na sala" /></div>
      <div className="text-center">
        <p className="text-sm text-haze">Escaneie com a câmera do celular ou digite o código</p>
        <p className="font-display text-4xl font-black tracking-[.16em]" data-testid="room-code">{view.code}</p>
        <Button small tone="ghost" className="mt-3" onClick={share}>{copied ? 'Link copiado' : 'Enviar link'}</Button>
      </div>
      <ul className="space-y-2">
        {seats.map((s) => (
          <li key={s.role} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-groove bg-deck px-4" data-testid={`seat-${s.role}`}>
            <span className={`min-w-0 truncate font-display text-sm font-bold ${s.tone}`}>{s.name}</span>
            <span className="flex shrink-0 items-center gap-2 text-sm">
              {s.claimed ? <><Dot on={s.connected} />{s.connected ? 'Conectado' : 'Fora do ar'}
                <ConfirmButton small tone="ghost" ask="Confirmar" onConfirm={() => room.act({ a: 'free', role: s.role })}>Liberar</ConfirmButton></> : <span className="text-haze">{s.role === 'dj' ? 'Sem DJ' : 'Aguardando…'}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
