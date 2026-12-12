/** Utilidades de dispositivo: orientação, tela cheia, tela sempre ligada, vibração. */

export const canFullscreen = () =>
  !!(document.documentElement.requestFullscreen || (document.documentElement as unknown as { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen);

export async function toggleFullscreen() {
  const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      await (document.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
    } else {
      await (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.());
    }
  } catch {
    /* sem suporte */
  }
}

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/** Tenta travar em paisagem (funciona no Chrome Android em tela cheia / PWA). */
export async function lockLandscape(): Promise<boolean> {
  try {
    const o = screen.orientation as LockableOrientation | undefined;
    if (o?.lock) {
      await o.lock('landscape');
      return true;
    }
  } catch {
    /* navegador não permite (ex.: iOS Safari) — usamos a rotação via CSS */
  }
  return false;
}

export function unlockOrientation() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* ignore */
  }
}

let wakeLock: { release: () => Promise<void> } | null = null;
let wantWake = false;

export async function keepScreenOn(on: boolean) {
  wantWake = on;
  const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
  try {
    if (on && !wakeLock && nav.wakeLock) wakeLock = await nav.wakeLock.request('screen');
    if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantWake) {
    wakeLock = null;
    void keepScreenOn(true);
  }
});

export const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* ignore */
  }
};
