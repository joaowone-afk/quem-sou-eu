import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameView } from '../../shared/types';
import { sfx } from '../lib/sfx';

/** Animação de acerto, erro, roubo e moeda. Aparece nos três aparelhos ao revelar. */
export function ResultFx({ view }: { view: GameView }) {
  const key = view.phase === 'reveal' ? view.round!.n : 0;
  const prev = useRef(key); // quem recarrega a página não revê a animação
  const [show, setShow] = useState(0);
  useEffect(() => {
    if (key === prev.current) return;
    prev.current = key;
    const res = view.round?.result;
    if (!key || !res) return setShow(0);
    // Espera a carta terminar de virar.
    const a = setTimeout(() => {
      setShow(key);
      sfx[res.outcome === 'kept' ? 'hit' : res.outcome === 'stolen' ? 'steal' : 'miss']();
      if (res.coin) setTimeout(sfx.coin, 900);
    }, 900);
    const b = setTimeout(() => setShow(0), 3700);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [key]); // eslint-disable-line

  const r = view.round;
  if (!r?.result) return null;
  const res = r.result;
  const look = {
    kept: { bg: 'bg-hit text-night', title: 'ACERTOU!', sub: `${view.teams[r.team - 1].name} fica com a carta` },
    stolen: { bg: 'bg-gold text-night', title: 'ROUBO DE CARTA!', sub: `${view.teams[(res.cardTo ?? 1) - 1].name} levou a carta` },
    discarded: { bg: 'bg-[#d42f42] text-white', title: 'ERROU!', sub: 'Carta descartada' },
  }[res.outcome];
  return (
    <AnimatePresence>
      {show === r.n && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-0 z-30 grid place-items-center bg-night/70" role="alert">
          {res.outcome === 'kept' && <Confetti n={26} />}
          <motion.div className={`w-full px-6 py-8 text-center ${look.bg}`}
            initial={res.outcome === 'stolen' ? { x: '-110%', skewX: -14 } : { scale: 0.4, rotate: -6 }}
            animate={res.outcome === 'discarded' ? { scale: 1, rotate: 0, x: [0, -16, 16, -10, 10, 0] } : { x: 0, skewX: 0, scale: 1, rotate: -3 }}
            transition={{ type: res.outcome === 'discarded' ? 'tween' : 'spring', duration: 0.5, stiffness: 170, damping: 15 }}>
            <p className="font-display text-[clamp(1.9rem,10vw,3rem)] font-black leading-none">{look.title}</p>
            <p className="mt-2 text-lg font-semibold">{look.sub}</p>
            <p className="mt-1 font-display text-3xl font-black tabular-nums">{r.card?.year}</p>
          </motion.div>
          {res.coin && (
            <motion.div initial={{ y: 260, rotateY: 0, opacity: 0 }} animate={{ y: [260, 130, 160], rotateY: 1440, opacity: 1 }} transition={{ duration: 1.3, delay: 0.5 }}
              className="absolute flex items-center gap-3 rounded-full bg-gold px-5 py-3 font-display font-black text-night">♪ +1 MOEDA</motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Confetti({ n = 60, loop }: { n?: number; loop?: boolean }) {
  const bits = useMemo(() => Array.from({ length: n }, (_, i) => ({
    x: Math.random() * 100, d: Math.random() * 1.2, t: 2 + Math.random() * 2, r: Math.random() * 900, c: ['#8b3dff', '#2f7bff', '#ff2e93', '#ffc53d', '#fff'][i % 5],
  })), [n]);
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.i key={i} className="absolute top-0 block h-4 w-2.5 rounded-sm" style={{ left: `${b.x}%`, background: b.c }}
          initial={{ y: -30, opacity: 1 }} animate={{ y: '105vh', rotate: b.r }} transition={{ duration: b.t, delay: b.d, ease: 'linear', repeat: loop ? 3 : 0 }} />
      ))}
    </div>
  );
}
