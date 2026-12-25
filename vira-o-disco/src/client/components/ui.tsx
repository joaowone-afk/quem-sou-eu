import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { TeamId } from '../../shared/types';

type Tone = 'main' | 'volt' | 'magenta' | 'gold' | 'hit' | 'miss' | 'ghost';
const tones: Record<Tone, string> = {
  main: 'bg-violet text-white shadow-[0_5px_0_#5714b8]',
  volt: 'bg-[#1f68ea] text-white shadow-[0_5px_0_#123f94]',
  magenta: 'bg-[#e0187a] text-white shadow-[0_5px_0_#8d0c4b]',
  gold: 'bg-gold text-night shadow-[0_5px_0_#a87600]',
  hit: 'bg-hit text-night shadow-[0_5px_0_#0b7f4e]',
  miss: 'bg-[#d42f42] text-white shadow-[0_5px_0_#7f1622]',
  ghost: 'bg-white/8 text-white border border-white/20',
};

export function Button({ tone = 'main', small, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; small?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={`rounded-2xl font-semibold transition-transform active:translate-y-0.5 disabled:opacity-40 disabled:active:translate-y-0 ${
        small ? 'min-h-11 px-4 text-sm' : 'min-h-14 w-full px-5 font-display text-[15px] font-bold leading-tight'
      } ${tones[tone]} ${className}`}
    />
  );
}

export const teamText = (t: TeamId) => (t === 1 ? 'text-[#7fb0ff]' : 'text-[#ff86c0]');
export const teamBorder = (t: TeamId) => (t === 1 ? 'border-volt' : 'border-magenta');
export const teamBg = (t: TeamId) => (t === 1 ? 'bg-volt' : 'bg-magenta');

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-groove bg-deck/90 p-4 ${className}`}>{children}</section>;
}

export function Vinyl({ size, spin, children }: { size: number | string; spin?: boolean; children?: ReactNode }) {
  return (
    <div className="relative grid place-items-center" style={{ width: size }}>
      <div className={`vinyl grid w-full place-items-center ${spin ? 'spin' : ''}`} aria-hidden>
        <div className="vinyl-label grid w-[36%] place-items-center" style={{ aspectRatio: 1 }}>
          <div className="w-[14%] rounded-full bg-night" style={{ aspectRatio: 1 }} />
        </div>
      </div>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

export function QR({ text, label }: { text: string; label: string }) {
  const svg = useMemo(() => {
    const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const n = q.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, n };
  }, [text]);
  return (
    <svg viewBox={`-3 -3 ${svg.n + 6} ${svg.n + 6}`} role="img" aria-label={label} className="block w-full rounded-xl bg-white" shapeRendering="crispEdges">
      <path d={svg.d} fill="#090a1c" />
    </svg>
  );
}

export function Coins({ n, reserved, big, label }: { n: number; reserved?: boolean; big?: boolean; label?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 font-display font-bold text-gold ${big ? 'text-xl' : 'text-sm'}`} aria-label={`${n} moedas`}>
      <motion.span
        key={n}
        initial={{ rotateY: 0, scale: 1.7 }} animate={{ rotateY: 720, scale: 1 }} transition={{ duration: 0.9 }}
        className={`grid place-items-center rounded-full border-2 border-[#a87600] bg-gold text-night ${big ? 'size-8 text-base' : 'size-5 text-[10px]'}`} aria-hidden
      >♪</motion.span>
      <span data-testid={label ? undefined : 'coins'}>{n}</span>{(big || label) && <span className="font-sans text-sm font-semibold">{n === 1 ? 'moeda' : 'moedas'}</span>}
      {reserved && <span className="font-sans text-xs font-medium text-white">1 reservada</span>}
    </span>
  );
}

export function Dot({ on }: { on: boolean }) {
  return <span className={`inline-block size-2.5 rounded-full ${on ? 'bg-hit' : 'bg-miss'}`} aria-hidden />;
}

export function Toast({ text }: { text: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-4" role="status">
      <AnimatePresence>
        {text && (
          <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}
            className="rounded-2xl bg-white px-5 py-3 text-center font-semibold text-night shadow-2xl">{text}</motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-40 flex items-end justify-center bg-night/80 backdrop-blur-sm" onClick={onClose}>
      <motion.div role="dialog" aria-label={title} initial={{ y: 200 }} animate={{ y: 0 }} transition={{ type: 'spring', damping: 26, stiffness: 260 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-groove bg-deck p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <Button small tone="ghost" onClick={onClose}>Fechar</Button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

/** Botão que pede um segundo toque antes de executar. */
export function ConfirmButton({ children, ask, onConfirm, ...p }: { ask: string; onConfirm: () => void } & Parameters<typeof Button>[0]) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return <Button {...p} tone={armed ? 'miss' : p.tone} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>{armed ? ask : children}</Button>;
}

export function Ring({ progress, children, size = 200 }: { progress: number; children: ReactNode; size?: number }) {
  const c = 2 * Math.PI * 46;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <Vinyl size={size} spin={progress > 0} />
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#ff2e93" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, progress)))} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="grid size-[44%] place-items-center rounded-full bg-night font-display text-4xl font-black tabular-nums">{children}</div>
      </div>
    </div>
  );
}
