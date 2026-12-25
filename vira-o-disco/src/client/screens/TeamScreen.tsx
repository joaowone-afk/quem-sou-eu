import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { TARGET_CARDS, roleTeam, type GameView, type RoundView } from '../../shared/types';
import { MusicCard } from '../components/MusicCard';
import { PlayStage } from '../components/PlayStage';
import { Scanner } from '../components/Scanner';
import { SpotifySetup } from '../components/SpotifySetup';
import { Timeline, slotLabel } from '../components/Timeline';
import { Button, Coins, Panel, Ring, Vinyl, teamBg, teamText } from '../components/ui';
import { RotateHint } from '../components/RotateHint';
import { useWide } from '../lib/useWide';
import { sfx } from '../lib/sfx';
import { useNow, type RoomConn } from '../lib/useRoom';

export function TeamScreen({ view, room }: { view: GameView; room: RoomConn }) {
  const id = roleTeam(view.me)!;
  const me = view.teams[id - 1];
  const r = view.round;
  const mine = r?.team === id;
  const placing = view.phase === 'place' && mine;
  const wide = useWide();
  const [upright, setUpright] = useState(false);
  // Quem está escaneando ou no Spotify não precisa girar o aparelho.
  const holding = r?.scanner === view.me && (view.phase === 'scan' || view.phase === 'listen');
  const won = view.phase === 'reveal' ? r?.card?.id : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))] wide:max-w-5xl wide:gap-2.5 wide:pb-[max(.5rem,env(safe-area-inset-bottom))] wide:pl-[max(1rem,env(safe-area-inset-left))] wide:pr-[max(1rem,env(safe-area-inset-right))] wide:pt-2">
      {!wide && !upright && !holding && <RotateHint onSkip={() => setUpright(true)} />}
      <header className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 wide:rounded-xl wide:py-1 ${teamBg(id)}`}>
        <h1 className="truncate font-display text-lg font-extrabold">{me.name}</h1>
        <div className="flex shrink-0 items-center gap-3 rounded-full bg-night px-3 py-1.5">
          <span className="text-sm font-semibold" aria-label={`${me.timeline.length} cartas de ${TARGET_CARDS}`}><b data-testid="cards">{me.timeline.length}</b>/{TARGET_CARDS} cartas</span>
          <Coins n={me.coins} reserved={!mine && r?.bet === true && !r.result} />
        </div>
      </header>

      <AnimatePresence mode="wait">
        <motion.div key={`${view.phase === 'review' ? 'place' : view.phase}-${r?.n ?? 0}-${mine}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }} className="flex flex-1 flex-col gap-4 wide:gap-2.5">
          <Stage view={view} room={room} mine={mine} />
        </motion.div>
      </AnimatePresence>

      {!placing && view.phase !== 'lobby' && !(wide && (holding || view.phase === 'reveal')) && (
        <section>
          <h2 className={`mb-2 font-semibold wide:mb-0 ${teamText(id)}`}>Sua linha do tempo</h2>
          <Timeline cards={me.timeline} team={id} highlight={won} slot={mine && view.phase === 'review' ? r!.slot : null} />
        </section>
      )}
    </main>
  );
}

function Stage({ view, room, mine }: { view: GameView; room: RoomConn; mine: boolean }) {
  const r = view.round;
  if (view.phase === 'lobby' || !r) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center wide:flex-row wide:gap-8">
        <Vinyl size="clamp(110px, 34vmin, 180px)" spin={view.phase === 'ready'} />
        <div><h2 className="font-display text-xl font-extrabold">{view.phase === 'ready' ? 'A partida começou!' : 'Você está na sala'}</h2>
          <p className="mt-2 text-haze">{view.phase === 'ready' ? 'O host vai sortear a primeira carta.' : 'Aguarde o host iniciar a partida.'}</p></div>
        {view.phase === 'lobby' && !view.dj.claimed && <SpotifySetup />}
      </div>
    );
  }
  if (view.phase === 'reveal') return <Reveal view={view} r={r} />;
  if (!mine) return <Opponent view={view} r={r} room={room} />;

  const isScanner = r.scanner === view.me;
  if (view.phase === 'scan') {
    return isScanner ? (<div className="flex flex-col gap-4 wide:grid wide:flex-1 wide:grid-cols-[1fr_1.2fr] wide:items-center wide:gap-8">
      <Turn text="É a sua vez!" sub="Escaneie a carta na tela do host." />
      {!view.paused && <Scanner hint="A câmera é usada só para ler a carta" onRead={async (text) => { if (await room.act({ a: 'scan', text })) sfx.scan(); }} />}
    </div>) : <><Turn text="É a sua vez!" sub="O DJ vai escanear a carta. Prepare o ouvido." /><div className="grid flex-1 place-items-center"><Vinyl size="clamp(90px, 30vmin, 200px)" /></div></>;
  }
  if (view.phase === 'listen') return isScanner ? <PlayStage round={r} room={room} isDj={false} /> : <Listening r={r} room={room} autoNext />;
  return <Play view={view} r={r} room={room} />;
}

const Turn = ({ text, sub }: { text: string; sub: string }) => (
  <div><h2 className="font-display text-2xl font-extrabold">{text}</h2><p className="mt-1 text-haze">{sub}</p></div>
);

function Listening({ r, room, autoNext }: { r: RoundView; room: RoomConn; autoNext?: boolean }) {
  const now = useNow(room.offset, !room.view!.paused);
  const left = r.listenEndsAt - now;
  const over = left <= 0;
  const { act, online } = room;
  useEffect(() => { if (autoNext && over && online) { sfx.timeUp(); void act({ a: 'listenDone' }); } }, [autoNext, over, online, act]);
  return (
    <div className="flex flex-col items-center gap-3 text-center wide:flex-row wide:justify-center wide:gap-6">
      <Ring size={120} progress={Math.min(1, left / 10_000)}>{Math.max(0, Math.min(10, Math.ceil(left / 1000)))}</Ring>
      <p className="font-semibold">{now < r.listenStartsAt ? 'A música vai começar…' : over ? 'Tempo!' : 'Ouçam a música'}</p>
      {autoNext && over && <Button onClick={() => act({ a: 'listenDone' })}>CONTINUAR</Button>}
    </div>
  );
}

/** Resposta + posição na linha do tempo. */
function Play({ view, r, room }: { view: GameView; r: RoundView; room: RoomConn }) {
  const wide = useWide();
  const { act, busy, offset } = room;
  const me = view.teams[r.team - 1];
  const locked = view.phase === 'review';
  const now = useNow(offset, !locked && !view.paused);
  const [song, setSong] = useState('');
  const [artist, setArtist] = useState('');
  const wait = Math.ceil((r.confirmAt - now) / 1000);

  return (<>
    <Panel className="wide:!px-4 wide:!py-2">
      <h2 className={`font-display text-base font-bold wide:text-sm ${!r.answered && !locked ? 'wide:sr-only' : ''}`}>1. Que música é essa?</h2>
      {r.answered ? (
        <div className="mt-2 wide:mt-0 wide:flex wide:flex-wrap wide:items-baseline wide:gap-x-4"><p className="font-semibold">{r.answer?.song}</p><p className="text-haze">{r.answer?.artist}</p>
          <p className="mt-2 text-sm text-gold wide:mt-0">Enviada ao host. O resultado sai na revelação.</p></div>
      ) : locked ? <p className="mt-2 text-haze">Sem resposta nesta rodada.</p> : (
        <form className="mt-3 space-y-3 wide:mt-1 wide:flex wide:items-end wide:gap-3 wide:space-y-0" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); void act({ a: 'answer', song, artist }); }}>
          <p className="text-sm text-haze wide:hidden">Acerte a música e o artista para ganhar 1 moeda. É opcional.</p>
          <div className="wide:flex-1"><label htmlFor="song" className="mb-1 wide:mb-0 block text-sm font-medium">Nome da música</label>
            <input id="song" value={song} onChange={(e) => setSong(e.target.value)} maxLength={80} autoComplete="off" autoCorrect="off" spellCheck={false} className="h-12 w-full rounded-xl border-2 border-groove bg-night px-3 text-base wide:h-11" /></div>
          <div className="wide:flex-1"><label htmlFor="artist" className="mb-1 wide:mb-0 block text-sm font-medium">Artista ou banda</label>
            <input id="artist" value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={80} autoComplete="off" autoCorrect="off" spellCheck={false} className="h-12 w-full rounded-xl border-2 border-groove bg-night px-3 text-base wide:h-11" /></div>
          <Button type="submit" tone="gold" className="wide:!min-h-11 wide:!w-auto wide:shrink-0 wide:mb-1" disabled={busy || !song.trim() || !artist.trim()}>PEDIR VALIDAÇÃO</Button>
        </form>
      )}
    </Panel>
    {!locked ? (
      <Panel className="wide:flex wide:flex-col wide:!px-4 wide:!py-2">
        <div className="wide:sr-only"><h2 className="font-display text-base font-bold wide:shrink-0 wide:text-sm">2. Onde ela entra?</h2>
        <p className="mb-3 mt-1 text-sm text-haze wide:m-0 wide:truncate">{me.timeline.length ? 'Toque no + da posição. Arraste para o lado para ver todas as cartas.' : 'Sua primeira carta vale em qualquer ano. Toque no +.'}</p></div>
        <Timeline cards={me.timeline} team={r.team} slot={r.slot} onSlot={(slot) => act({ a: 'slot', slot })} />
        <div className="wide:order-first wide:mb-2 wide:grid wide:grid-cols-2 wide:items-center wide:gap-3">
        <p className="my-3 min-h-6 text-center font-semibold wide:my-0 wide:text-left" role="status" data-testid="slot-label">{r.slot === null ? (wide ? 'Onde ela entra? Toque no +' : 'Nenhuma posição escolhida') : slotLabel(me.timeline, r.slot)}</p>
        <Button className="wide:!min-h-12" disabled={busy || r.slot === null || wait > 0} onClick={() => act({ a: 'confirm' })}>
          {r.slot !== null && wait > 0 ? `CONFIRMAR EM ${wait}s` : 'CONFIRMAR POSIÇÃO'}
        </Button></div>
        {r.slot !== null && wait > 0 && <p className="mt-3 wide:hidden text-center text-sm text-haze">O adversário tem um instante para apostar.</p>}
      </Panel>
    ) : <Panel className="text-center"><h2 className="font-display text-lg font-bold">Posição confirmada</h2><p className="mt-1 text-haze">{slotLabel(me.timeline, r.slot!)}. O host vai revelar a carta.</p></Panel>}
  </>);
}

function Opponent({ view, r, room }: { view: GameView; r: RoundView; room: RoomConn }) {
  const opp = view.teams[r.team - 1];
  const doing = { scan: 'está escaneando a carta', listen: 'está ouvindo a música', place: r.slot === null ? 'está pensando' : 'está escolhendo a posição', review: 'confirmou a posição' }[view.phase as 'scan'];
  return (<>
    <div className="text-center wide:flex wide:flex-wrap wide:items-baseline wide:justify-center wide:gap-x-3">
      <h2 className="font-display text-xl font-extrabold wide:text-base">AGUARDANDO A VEZ DO ADVERSÁRIO</h2>
      <p className="mt-1 text-haze wide:mt-0">{opp.name} {doing}.</p>
    </div>
    {view.phase === 'listen' && <Listening r={r} room={room} />}
    <Panel className="relative wide:!px-4 wide:!py-2">
      <h3 className={`mb-2 font-semibold wide:mb-1 ${teamText(r.team)}`}>Linha do tempo de {opp.name}</h3>
      <Timeline cards={opp.timeline} team={r.team} slot={r.slot} />
      {r.slot !== null && <p className="mt-2 text-center font-semibold wide:absolute wide:right-4 wide:top-2 wide:mt-0" data-testid="opp-slot">{slotLabel(opp.timeline, r.slot)}</p>}
    </Panel>
    {r.bet ? (
      <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="rounded-3xl bg-gold p-4 text-center text-night wide:flex wide:items-baseline wide:justify-center wide:gap-3 wide:p-2.5">
        <p className="font-display font-extrabold">APOSTA FEITA</p><p className="font-medium">Se eles errarem, a carta é sua.</p>
      </motion.div>
    ) : view.phase !== 'review' && (
      <div className="space-y-2 wide:grid wide:grid-cols-2 wide:items-center wide:gap-4 wide:space-y-0">
        <Button tone="gold" className="wide:!min-h-12" disabled={!r.canBet || room.busy} onClick={async () => { if (await room.act({ a: 'bet' })) sfx.bet(); }}>APOSTAR E ROUBAR</Button>
        <p className="text-center text-sm text-haze">{r.betBlock ?? 'Custa 1 moeda. Aposte se achar que a posição está errada.'}</p>
      </div>
    )}
  </>);
}

function Reveal({ view, r }: { view: GameView; r: RoundView }) {
  const wide = useWide();
  const me = view.teams[roleTeam(view.me)! - 1];
  const [flip, setFlip] = useState(false);
  useEffect(() => { const t = setTimeout(() => setFlip(true), 250); return () => clearTimeout(t); }, []);
  const res = r.result!;
  return (
    <div className="space-y-4 text-center wide:flex wide:flex-1 wide:items-center wide:gap-6 wide:space-y-0">
      <div className="shrink-0"><MusicCard card={r.card} flipped={flip} width={wide ? 200 : 210} /></div>
      <div className="min-w-0 flex-1 space-y-3 wide:text-left">
      <p className="font-semibold wide:text-lg" data-testid="outcome">
        {res.outcome === 'kept' ? `${view.teams[r.team - 1].name} acertou a posição.` : res.outcome === 'stolen' ? `${view.teams[res.cardTo! - 1].name} roubou a carta!` : `${view.teams[r.team - 1].name} errou. Carta descartada.`}
        {res.coin && ' Música e artista certos: +1 moeda.'}
        {res.bet && res.correct && ' A aposta foi perdida.'}
      </p>
      {wide && <><h2 className={`font-semibold ${teamText(me.id)}`}>Sua linha do tempo</h2><Timeline cards={me.timeline} team={me.id} highlight={r.card?.id} /></>}
      </div>
    </div>
  );
}
