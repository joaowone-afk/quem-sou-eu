import { motion } from 'framer-motion';
import type { PublicCard } from '../../shared/types';
import { QR, Vinyl } from './ui';

/** Carta frente/verso. `url` só existe no aparelho do host; nos times a frente mostra o disco. */
export function MusicCard({ url, number, card, flipped, width = 250 }: {
  url?: string | null; number?: number | null; card: PublicCard | null; flipped: boolean; width?: number;
}) {
  return (
    <div style={{ width, aspectRatio: '5 / 7', perspective: 1200 }} className="relative mx-auto" data-testid="music-card">
      <motion.div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }} initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 60, damping: 13 }}>
        <div className="face face-front flex flex-col items-center justify-around px-4 py-4" aria-hidden={flipped}>
          {width >= 200 && <Wordmark />}
          <div className="w-[88%]">
            {url ? <QR text={url} label="QR Code da música no Spotify" /> : <Vinyl size="100%" />}
          </div>
          <div className={width >= 200 ? 'flex w-full items-center justify-between text-[11px] text-haze' : 'hidden'}>
            <span>{url ? 'Escaneie e ouça' : 'Que ano é este?'}</span>
            <span className="tabular-nums">{number ? `nº ${String(number).padStart(3, '0')}` : ''}</span>
          </div>
        </div>
        <div className="face face-back flex flex-col items-center justify-between px-5 py-6 text-center" style={{ transform: 'rotateY(180deg)' }} aria-hidden={!flipped}>
          {card && flipped && (<>
            <p className="text-lg font-semibold leading-tight">{card.artist}</p>
            <p className="text-balance font-display text-[22px] font-extrabold leading-tight [overflow-wrap:anywhere]">{card.title}</p>
            <div>
              <p className="font-display text-5xl font-black tabular-nums" data-testid="card-year">{card.year}</p>
              <p className="mt-2 text-xs font-medium">{card.genre}</p>
            </div>
          </>)}
        </div>
      </motion.div>
    </div>
  );
}

export function Wordmark({ big }: { big?: boolean }) {
  return (
    <span className={`font-display font-black leading-[.95] tracking-tight ${big ? 'text-center text-[clamp(2.6rem,14vw,4rem)]' : 'text-sm'}`}>
      <span className="text-white">VIRA O </span>{big && <br />}
      <span className="bg-linear-to-r from-[#7fb0ff] via-[#c79bff] to-[#ff86c0] bg-clip-text text-transparent">DISCO</span>
    </span>
  );
}
