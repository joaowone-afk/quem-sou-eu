import { useEffect, useState, type ReactNode } from 'react';
import { lockLandscape, unlockOrientation } from '../lib/device';

function usePortrait() {
  const mq = () => window.matchMedia('(orientation: portrait)').matches;
  const [portrait, setPortrait] = useState(mq);
  useEffect(() => {
    const m = window.matchMedia('(orientation: portrait)');
    const on = () => setPortrait(m.matches);
    m.addEventListener?.('change', on);
    window.addEventListener('resize', on);
    return () => {
      m.removeEventListener?.('change', on);
      window.removeEventListener('resize', on);
    };
  }, []);
  return portrait;
}

/**
 * Palco em PAISAGEM para as telas de testa (apresentação, contagem, revelação).
 * 1) tenta travar a orientação (Android em tela cheia);
 * 2) se o aparelho continuar em pé, gira o conteúdo 90° via CSS e mostra
 *    a dica para virar o celular — funciona inclusive no iPhone com rotação travada.
 */
export function Stage({ children, className = '', tone = 'dark' }: { children: ReactNode; className?: string; tone?: 'dark' | 'light' | 'yellow' }) {
  const portrait = usePortrait();
  useEffect(() => {
    if (document.fullscreenElement) void lockLandscape();
    return () => {
      if (document.fullscreenElement) unlockOrientation();
    };
  }, []);
  const bg = {
    dark: 'bg-ink text-white',
    light: 'bg-white text-black',
    yellow: 'bg-yellow text-ink',
  }[tone];
  return (
    <div className={`stage ${portrait ? 'rotated' : ''} ${bg}`} data-rotated={portrait ? 'yes' : 'no'}>
      <div className={`relative flex h-full w-full flex-col items-center justify-center p-[3vmin] ${className}`}>
        {children}
        {portrait && (
          <div className="pointer-events-none absolute bottom-[1.5vmin] left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1 text-[2.6vmin] font-bold text-white">
            ↻ Vire o celular de lado
          </div>
        )}
      </div>
    </div>
  );
}

export function BigNumber({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div key={value} className={`anim-pop font-display leading-none tabular-nums ${className}`}>
      {value}
    </div>
  );
}

/** Ajusta o tamanho da fonte ao comprimento do nome para caber em uma tela de celular deitado. */
export function fitSize(text: string, base = 22) {
  const n = text.length;
  const vmin = n <= 6 ? base : n <= 10 ? base * 0.8 : n <= 16 ? base * 0.6 : n <= 24 ? base * 0.46 : base * 0.36;
  return `${vmin}vmin`;
}
