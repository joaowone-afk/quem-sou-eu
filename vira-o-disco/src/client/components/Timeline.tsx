import { AnimatePresence, motion } from 'framer-motion';
import { Fragment, useEffect, useRef } from 'react';
import type { PublicCard, TeamId } from '../../shared/types';
import { teamBg, teamBorder, teamText } from './ui';

interface Props {
  cards: PublicCard[];
  team: TeamId;
  /** Posição escolhida para a carta misteriosa. */
  slot?: number | null;
  /** Presente só para o time da vez: torna as posições tocáveis. */
  onSlot?: (slot: number) => void;
  highlight?: string | null;
  compact?: boolean;
}

export function slotLabel(cards: PublicCard[], i: number): string {
  if (!cards.length) return 'Primeira carta';
  if (i === 0) return `Antes de ${cards[0].year}`;
  if (i === cards.length) return `Depois de ${cards[i - 1].year}`;
  return `Entre ${cards[i - 1].year} e ${cards[i].year}`;
}

export function Timeline({ cards, team, slot = null, onSlot, highlight, compact }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Rola só a linha do tempo, nunca a página.
    const el = box.current?.querySelector<HTMLElement>('[data-focus="true"]');
    if (el && box.current) box.current.scrollTo({ left: el.offsetLeft - box.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [slot, highlight, cards.length]);

  if (!cards.length && !onSlot && slot === null) {
    return <p className={`rounded-2xl border border-dashed border-white/20 text-center text-sm text-haze ${compact ? 'py-3' : 'py-6'}`}>Nenhuma carta ainda</p>;
  }

  const renderSlot = (i: number) => {
    const on = slot === i;
    if (!onSlot && !on) return null;
    const inner = on
      ? <motion.span layoutId={`ghost-${team}`} className={`grid place-items-center rounded-xl border-2 bg-white font-display font-black text-night ${teamBorder(team)} ${compact ? 'h-16 w-11 text-2xl' : 'h-28 w-20 text-4xl wide:h-[104px]'}`}>?</motion.span>
      : <span className="grid h-28 w-12 wide:h-[104px] place-items-center rounded-xl border-2 border-dashed border-white/45 bg-night/80 text-2xl text-white">+</span>;
    return onSlot ? (
      <button type="button" data-focus={on} data-testid={`slot-${i}`} aria-label={slotLabel(cards, i)} aria-pressed={on} onClick={() => onSlot(i)} className="relative shrink-0 rounded-xl">{inner}</button>
    ) : <span data-focus className="relative shrink-0" data-testid="ghost">{inner}</span>;
  };

  return (
    <div ref={box} className="no-bar relative -mx-4 overflow-x-auto px-4 py-1" data-testid={`timeline-${team}`} tabIndex={0} aria-label="Linha do tempo">
      <div className="relative flex w-max min-w-full items-center gap-2">
        <div className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 pointer-events-none rounded-full opacity-50 ${teamBg(team)}`} aria-hidden />
        {renderSlot(0)}
        <AnimatePresence initial={false}>
          {cards.map((c, i) => (
            <Fragment key={c.id}>
              <motion.article layout data-focus={highlight === c.id} data-testid="tl-card" data-year={c.year}
                initial={{ y: -70, opacity: 0, rotate: -12, scale: 1.3 }} animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}
                className={`relative flex shrink-0 flex-col justify-between overflow-hidden rounded-xl border-2 bg-[#1a1d42] ${teamBorder(team)} ${highlight === c.id ? 'shadow-[0_0_22px_rgb(255_255_255/.6)]' : ''} ${compact ? 'h-16 w-20 p-1.5' : 'h-28 w-24 p-2 wide:h-[104px] wide:w-28'}`}>
                <p className={`truncate leading-tight ${compact ? 'text-[10px]' : 'text-xs text-haze'}`}>{c.artist}</p>
                <p className={`font-semibold leading-tight ${compact ? 'truncate text-[10px]' : 'line-clamp-2 text-[13px]'}`}>{c.title}</p>
                <p className={`font-display font-extrabold leading-none tabular-nums ${teamText(team)} ${compact ? 'text-sm' : 'text-xl'}`}>{c.year}</p>
              </motion.article>
              {renderSlot(i + 1)}
            </Fragment>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
