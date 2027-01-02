import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { PlayerSetup } from '../../engine/types';
import { avatarSrc } from '../lib/look';
import { play } from '../lib/sound';

const ICONS = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', close: 'M6 6l12 12M18 6L6 18', check: 'M5 13l5 5 9-11',
  menu: 'M4 7h16M4 12h16M4 17h16', board: 'M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v13', dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  crown: 'M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10', minus: 'M6 12h12', plus: 'M12 6v12M6 12h12', eye: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z',
};
export const Icon = ({ name, size = 22 }: { name: keyof typeof ICONS; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

type BtnProps = { children: ReactNode; onClick?: () => void; kind?: 'main' | 'soft' | 'line'; disabled?: boolean; id?: string; autoFocus?: boolean };
export const Button = ({ children, onClick, kind = 'main', ...rest }: BtnProps) => (
  <button type="button" className={`btn ${kind}`} onClick={() => { play('tap'); onClick?.(); }} {...rest}>{children}</button>
);
export const IconButton = ({ icon, label, onClick, disabled }: { icon: keyof typeof ICONS; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="icon-btn" aria-label={label} title={label} disabled={disabled} onClick={() => { play('tap'); onClick(); }}><Icon name={icon} /></button>
);

export const Avatar = ({ p, size = 44 }: { p: PlayerSetup; size?: number }) => (
  <span className="avatar" style={{ '--c': p.color, '--s': `${size}px` } as CSSProperties}><img src={avatarSrc(p.avatar)} alt="" /></span>
);

/** O fio entre as linhas: assinatura visual do jogo. A pista sempre aparece entre dois fios. */
export const Thread = ({ flip }: { flip?: boolean }) => (
  <svg className="thread" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true" style={flip ? { transform: 'scale(1,-1)' } : undefined}>
    <path d="M2 9C60 9 90 3 140 5S230 12 270 8 350 3 398 6" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
  </svg>
);
export const Clue = ({ text, by }: { text: string; by: string }) => (
  <figure className="clue"><figcaption>{by}</figcaption><Thread /><blockquote className={text.length > 70 ? 'long' : ''}>{text}</blockquote><Thread flip /></figure>
);

/** Painel modal. O elemento dialog já prende o foco e fecha com Esc. */
export function Sheet({ title, children, onClose, full }: { title: string; children: ReactNode; onClose: () => void; full?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={full ? 'sheet full' : 'sheet'} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-in">
        <header><h2>{title}</h2><IconButton icon="close" label="Fechar" onClick={onClose} /></header>
        {children}
      </div>
    </dialog>
  );
}

export function Choice<T extends string>({ name, legend, options, value, onChange }: { name: string; legend: string; options: { value: T; name: string; text?: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset className={options.some((o) => o.text) ? 'choice rich' : 'choice'}>
      <legend>{legend}</legend>
      <div>{options.map((o) => (
        <label key={o.value}><input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => { play('tap'); onChange(o.value); }} /><span><b>{o.name}</b>{o.text && <small>{o.text}</small>}</span></label>
      ))}</div>
    </fieldset>
  );
}
export const Stepper = ({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) => (
  <div className="stepper" role="group" aria-label={label}>
    <IconButton icon="minus" label={`Diminuir ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} />
    <output aria-live="polite">{value}</output>
    <IconButton icon="plus" label={`Aumentar ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} />
  </div>
);
