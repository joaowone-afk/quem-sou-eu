import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'pink' | 'yellow' | 'cyan' | 'violet' | 'lime' | 'coral' | 'ghost' | 'white';

const VARIANTS: Record<Variant, string> = {
  pink: 'bg-pink text-white shadow-[0_6px_0_#b0215c]',
  yellow: 'bg-yellow text-ink shadow-[0_6px_0_#b8941f]',
  cyan: 'bg-cyan text-ink shadow-[0_6px_0_#1a9a9d]',
  violet: 'bg-violet text-white shadow-[0_6px_0_#4f37b8]',
  lime: 'bg-lime text-ink shadow-[0_6px_0_#249255]',
  coral: 'bg-coral text-white shadow-[0_6px_0_#b0412a]',
  white: 'bg-white text-ink shadow-[0_6px_0_#a9a3c9]',
  ghost: 'bg-white/10 text-white ring-1 ring-white/15',
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
}

export function Button({ variant = 'pink', size = 'md', loading, className = '', children, disabled, ...rest }: BtnProps) {
  const sizes = {
    sm: 'px-3 py-2 text-sm rounded-xl',
    md: 'px-5 py-3 text-lg rounded-2xl',
    lg: 'px-6 py-4 text-xl rounded-3xl',
    xl: 'px-8 py-5 text-2xl sm:text-3xl rounded-3xl',
  }[size];
  const pressed = variant === 'ghost' ? 'active:scale-95' : 'active:translate-y-[5px] active:shadow-none';
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`font-display uppercase tracking-wide transition-all duration-100 select-none ${VARIANTS[variant]} ${sizes} ${pressed} disabled:opacity-40 disabled:pointer-events-none ${className}`}
      {...rest}
    >
      {loading ? <span className="inline-block animate-pulse">…</span> : children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-panel/90 ring-1 ring-white/10 backdrop-blur p-4 ${className}`}>{children}</div>;
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <h1 className={`font-display text-center leading-none ${small ? 'text-3xl' : 'text-[clamp(2.5rem,14vw,4.5rem)]'}`}>
      <span className="text-yellow text-stroke">QUEM</span> <span className="text-pink text-stroke">SOU</span>{' '}
      <span className="whitespace-nowrap">
        <span className="text-cyan text-stroke">EU</span>
        <span className="inline-block text-yellow anim-wobble">?</span>
      </span>
    </h1>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-3 py-3 text-left disabled:opacity-50"
    >
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-lime' : 'bg-white/20'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </span>
      <span className="min-w-0">
        <span className="block font-bold leading-tight">{label}</span>
        {hint && <span className="block text-xs text-white/60 leading-tight mt-0.5">{hint}</span>}
      </span>
    </button>
  );
}

export function formatMs(ms: number | null | undefined) {
  if (!ms && ms !== 0) return '—';
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return m ? `${m}min ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}
