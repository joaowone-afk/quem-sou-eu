import { useSyncExternalStore } from 'react';

/** Mesma regra da variante `wide:` do CSS. */
const mq = matchMedia('(orientation: landscape) and (min-width: 560px)');
export const useWide = () => useSyncExternalStore(
  (cb) => { mq.addEventListener('change', cb); return () => mq.removeEventListener('change', cb); },
  () => mq.matches,
);

type Lockable = ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> };
/** Só navegadores Android travam a rotação, e apenas em tela cheia. No iPhone, a pessoa gira o aparelho. */
export const canRotate = () => !!document.documentElement.requestFullscreen && typeof (screen.orientation as Lockable | undefined)?.lock === 'function' && matchMedia('(pointer: coarse)').matches;
export async function rotate(): Promise<boolean> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Lockable).lock!('landscape');
    return true;
  } catch { return false; }
}
