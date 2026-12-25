import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { go } from '../App';
import { TARGET_CARDS, type GameView } from '../../shared/types';
import { Confetti } from '../components/ResultFx';
import { Timeline } from '../components/Timeline';
import { Button, Coins, Panel, Vinyl, teamText } from '../components/ui';
import { sfx } from '../lib/sfx';
import type { RoomConn } from '../lib/useRoom';

export function FinalScreen({ view, room }: { view: GameView; room: RoomConn }) {
  useEffect(() => { sfx.win(); }, []);
  const draw = view.winner === 0;
  return (
    <main className={`mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-4 py-8 ${view.me !== 'host' ? 'wide:max-w-5xl wide:py-4' : ''}`}>
      {!draw && <Confetti loop />}
      <div className="flex flex-col items-center gap-4 text-center wide:flex-row wide:justify-center wide:gap-8">
        <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 12 }}><Vinyl size="clamp(110px, 36vmin, 170px)" spin /></motion.div>
        <motion.h1 initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="font-display text-4xl font-black leading-tight" data-testid="winner">
          {draw ? 'EMPATE!' : <><span className={teamText(view.winner as 1 | 2)}>{view.teams[view.winner! - 1].name}</span><br />VENCEU!</>}
        </motion.h1>
        <p className="text-haze wide:max-w-52">{view.endReason === 'target' ? `Primeiro a conquistar ${TARGET_CARDS} cartas.` : 'Partida encerrada pelo host.'}</p>
      </div>
      {view.teams.map((t) => (
        <Panel key={t.id}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className={`truncate font-display font-bold ${teamText(t.id)}`}>{t.name}</h2>
            <div className="flex shrink-0 items-center gap-3 font-semibold"><span>{t.timeline.length} {t.timeline.length === 1 ? 'carta' : 'cartas'}</span><Coins n={t.coins} /></div>
          </div>
          <Timeline cards={t.timeline} team={t.id} />
        </Panel>
      ))}
      <div className="mt-auto space-y-3">
        {view.me === 'host' ? <Button disabled={room.busy} onClick={() => room.act({ a: 'rematch' })}>NOVA PARTIDA</Button>
          : <p className="text-center text-haze">O host pode começar uma nova partida com os mesmos times.</p>}
        <Button tone="ghost" onClick={() => go('/')}>SAIR</Button>
      </div>
    </main>
  );
}
