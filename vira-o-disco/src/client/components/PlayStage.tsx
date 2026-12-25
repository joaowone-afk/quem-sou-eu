import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { LISTEN_MS, SPOTIFY_LOAD_MS, type RoundView } from '../../shared/types';
import { spotifyMode } from '../lib/session';
import { sfx } from '../lib/sfx';
import { useNow, type RoomConn } from '../lib/useRoom';
import { Button, Ring } from './ui';

/** Aparelho leitor, depois do scan: "VIRE O CELULAR!" → Spotify → 10 s → volta. */
export function PlayStage({ round, room, isDj }: { round: RoundView; room: RoomConn; isDj: boolean }) {
  const { act, offset, busy } = room;
  const paused = room.view!.paused;
  const now = useNow(offset, !paused);
  const playKey = `${round.n}:${round.replaysLeft}`;
  const opensAt = round.listenStartsAt - SPOTIFY_LOAD_MS;
  const [openedKey, setOpenedKey] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const wasHidden = useRef(false);
  const flipping = openedKey !== playKey && now < opensAt;
  const left = round.listenEndsAt - now;
  const over = left <= 0;
  const track = round.track;

  // Abre o Spotify sozinho no fim da animação. Quem recarrega a página depois disso usa o botão.
  useEffect(() => {
    if (!track || paused || openedKey === playKey) return;
    const wait = opensAt - (Date.now() + offset);
    if (wait < -1500) { setOpenedKey(playKey); setStuck(true); return; }
    const t = setTimeout(() => {
      setOpenedKey(playKey);
      setStuck(false);
      if (spotifyMode() === 'app') {
        location.href = track.uri;
        setTimeout(() => { if (!document.hidden) setStuck(true); }, 2200);
      } else if (window.open(track.url, '_blank')) void act({ a: 'opened' });
      else setStuck(true); // pop-up bloqueado: precisa de um toque
    }, Math.max(0, wait));
    return () => clearTimeout(t);
  }, [track?.uri, playKey, paused, openedKey, opensAt, offset, act]);

  useEffect(() => {
    const vis = () => {
      if (document.hidden) { wasHidden.current = true; void act({ a: 'opened' }); }
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [act]);

  const beeped = useRef('');
  useEffect(() => {
    if (!over || beeped.current === playKey) return;
    beeped.current = playKey;
    sfx.timeUp();
  }, [over, playKey]);

  // Voltou do Spotify com o tempo esgotado: segue direto para a jogada.
  useEffect(() => {
    if (isDj || !over || !wasHidden.current || document.hidden || !room.online || paused) return;
    wasHidden.current = false;
    void act({ a: 'listenDone' });
  }, [now, over, isDj, room.online, paused, act]);

  if (!track) return null;
  return (
    <div className="flex flex-col items-center gap-5 text-center wide:grid wide:flex-1 wide:grid-cols-[auto_1fr] wide:gap-8">
      <AnimatePresence>{flipping && !paused && <FlipOverlay />}</AnimatePresence>
      <Ring progress={over ? 0 : Math.min(1, left / LISTEN_MS)}>{over ? '0' : Math.min(10, Math.ceil(left / 1000))}</Ring>
      <div className="flex w-full flex-col items-center gap-5 wide:gap-3">
      <div role="status">
        <h2 className="font-display text-xl font-extrabold">{over ? 'TEMPO!' : now < round.listenStartsAt ? 'Abrindo o Spotify…' : 'Ouçam a música'}</h2>
        <p className="mt-1 text-haze">
          {over ? (isDj ? 'Pause a música. O time já pode jogar.' : 'Pause a música e volte para jogar.')
            : 'Não olhe a tela do Spotify: ela mostra o nome da música. Se não começar sozinha, toque no play.'}
        </p>
      </div>
      {stuck && !over && !round.playIssue && (
        <p className="rounded-2xl bg-gold px-4 py-3 font-semibold text-night">O Spotify não abriu sozinho. Toque no botão abaixo.</p>
      )}
      {over && !isDj && <Button tone="hit" disabled={busy} onClick={() => act({ a: 'listenDone' })}>VOLTAR AO JOGO</Button>}
      <a href={track.url} target="_blank" rel="noreferrer" onClick={() => { setOpenedKey(playKey); setStuck(false); void act({ a: 'opened' }); }}
        className="grid min-h-14 w-full place-items-center rounded-2xl bg-hit px-5 font-display text-[15px] font-bold text-night shadow-[0_5px_0_#0b7f4e]"
        style={over ? { background: 'transparent', color: '#fff', boxShadow: 'none', border: '1px solid rgb(255 255 255 / .25)' } : undefined}>
        ABRIR NO SPOTIFY
      </a>
      <div className="flex w-full gap-3">
        <Button small tone="ghost" className="flex-1" disabled={busy || round.replaysLeft < 1} onClick={() => act({ a: 'replay' })}>Ouvir de novo ({round.replaysLeft})</Button>
        <Button small tone="ghost" className="flex-1" disabled={busy || round.playIssue} onClick={() => act({ a: 'playIssue' })}>{round.playIssue ? 'Host avisado' : 'A faixa não toca'}</Button>
      </div>
      {round.playIssue && <p className="text-sm text-haze">O Spotify pode estar sem login, sem Premium ou sem a faixa no seu país. O host pode tocar no aparelho dele ou trocar a carta.</p>}
      </div>
    </div>
  );
}

function FlipOverlay() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="alert"
      className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-10 bg-violet p-8 text-center wide:gap-4 wide:p-4">
      <motion.div animate={{ rotateX: [0, 0, 180, 180] }} transition={{ duration: 1.5, repeat: Infinity, times: [0, 0.2, 0.7, 1] }} style={{ transformStyle: 'preserve-3d' }}
        className="grid h-56 w-32 place-items-center wide:h-36 wide:w-20 rounded-3xl border-8 border-white bg-night" aria-hidden>
        <span className="text-6xl">♪</span>
      </motion.div>
      <h1 className="font-display text-[clamp(2.2rem,12vw,3.6rem)] font-black leading-none">VIRE O CELULAR!</h1>
      <p className="text-lg font-medium">Tela para baixo. A música vai tocar por 10 segundos.</p>
    </motion.div>
  );
}
