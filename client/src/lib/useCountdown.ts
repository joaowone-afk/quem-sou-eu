import { useEffect, useRef, useState } from 'react';
import { serverNow } from './clock';

/** Segundos restantes (arredondado para cima) até `endsAt` (horário do servidor). */
export function useCountdown(endsAt: number | null | undefined, onSecond?: (s: number) => void) {
  const calc = () => (endsAt ? Math.max(0, Math.ceil((endsAt - serverNow()) / 1000)) : 0);
  const [secs, setSecs] = useState(calc);
  const cb = useRef(onSecond);
  cb.current = onSecond;
  const last = useRef<number | null>(null);

  useEffect(() => {
    last.current = null;
    if (!endsAt) return;
    let raf = 0;
    const tick = () => {
      const s = calc();
      if (s !== last.current) {
        last.current = s;
        setSecs(s);
        if (s > 0) cb.current?.(s);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    // fallback quando a aba está em segundo plano (rAF pausa)
    const iv = setInterval(tick, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);

  return secs;
}
