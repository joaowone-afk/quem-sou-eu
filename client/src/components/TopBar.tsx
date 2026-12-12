import { useEffect, useState } from 'react';
import { isSoundOn, onSoundChange, setSound } from '../lib/audio';
import { canFullscreen, toggleFullscreen } from '../lib/device';
import { useGame } from '../lib/game';
import { HostMenuButton } from './HostMenu';

export function SoundButton({ className = '' }: { className?: string }) {
  const [on, setOn] = useState(isSoundOn());
  useEffect(() => {
    const off = onSoundChange(setOn);
    return () => void off();
  }, []);
  return (
    <button
      type="button"
      aria-label={on ? 'Desativar sons' : 'Ativar sons'}
      onClick={() => setSound(!on)}
      className={`grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl ring-1 ring-white/15 active:scale-90 ${className}`}
    >
      {on ? '🔊' : '🔇'}
    </button>
  );
}

export function TopBar({ title }: { title?: string }) {
  const { state } = useGame();
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        {state && (
          <div className="font-display text-sm text-white/60 tracking-widest">
            SALA <span className="text-yellow">{state.code}</span>
          </div>
        )}
        {title && <div className="font-display text-xl truncate">{title}</div>}
      </div>
      <HostMenuButton />
      {canFullscreen() && (
        <button
          type="button"
          aria-label="Tela cheia"
          onClick={() => void toggleFullscreen()}
          className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-lg ring-1 ring-white/15 active:scale-90"
        >
          ⛶
        </button>
      )}
      <SoundButton />
    </div>
  );
}

export function ConnectionBanner() {
  const { conn, session } = useGame();
  if (conn === 'online' || conn === 'idle' || !session) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[100] bg-coral py-1.5 text-center text-sm font-bold text-white shadow-lg">
      {conn === 'offline' ? '📡 Conexão perdida — reconectando…' : '🔄 Reconectando…'}
    </div>
  );
}

export function Toasts() {
  const { toast, notice, clearNotice } = useGame();
  return (
    <>
      {toast && (
        <div className="fixed inset-x-4 bottom-6 z-[100] mx-auto max-w-md anim-rise rounded-2xl bg-white px-4 py-3 text-center font-bold text-ink shadow-2xl">
          {toast}
        </div>
      )}
      {notice && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-black/70 p-6" onClick={clearNotice}>
          <div className="anim-pop max-w-sm rounded-3xl bg-panel p-6 text-center ring-1 ring-white/10">
            <p className="text-lg font-bold">{notice}</p>
            <button className="mt-4 rounded-2xl bg-yellow px-6 py-2 font-display text-ink" onClick={clearNotice}>
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}
