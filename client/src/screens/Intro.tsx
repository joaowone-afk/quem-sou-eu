import { BigNumber, Stage, fitSize } from '../components/Stage';
import { sfx } from '../lib/audio';
import { useRoom } from '../lib/game';
import { useCountdown } from '../lib/useCountdown';

/** ETAPA 1 — "PREPARE-SE!" 5 s, sincronizado pelo servidor. */
export function Prepare() {
  const { state } = useRoom();
  const secs = useCountdown(state.phaseEndsAt, () => sfx.countdown());
  return (
    <Stage>
      <div className="font-display text-[5vmin] text-cyan anim-rise">A PARTIDA VAI COMEÇAR!</div>
      <div className="font-display text-[13vmin] leading-none text-yellow text-stroke anim-pop">PREPARE-SE!</div>
      <BigNumber value={secs} className="my-[2vmin] text-[30vmin] text-pink" />
      <div className="rounded-full bg-white/10 px-[4vmin] py-[1.5vmin] font-display text-[5.5vmin]">📱 Coloque o celular na testa!</div>
    </Stage>
  );
}

const CARD_COLORS = ['bg-pink', 'bg-cyan', 'bg-yellow', 'bg-lime', 'bg-violet', 'bg-coral'];

/** ETAPA 2 — apresentação geral de 10 s: cada um vê os personagens dos OUTROS. */
export function Showcase() {
  const { state } = useRoom();
  const secs = useCountdown(state.phaseEndsAt, () => sfx.showcaseTick());
  const n = state.players.length;
  const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 12 ? 4 : 5;
  const rows = Math.ceil(n / cols);
  const nameSize = rows <= 1 ? 9 : rows === 2 ? 6 : rows === 3 ? 4.2 : 3.2;

  return (
    <Stage className="!justify-start gap-[2vmin]">
      <div className="flex w-full items-center justify-between gap-4">
        <div className="font-display text-[6vmin] leading-none text-yellow">OLHE PARA OS OUTROS JOGADORES!</div>
        <div key={secs} className="anim-pop grid h-[14vmin] w-[14vmin] shrink-0 place-items-center rounded-full bg-pink font-display text-[9vmin] leading-none">
          {secs}
        </div>
      </div>
      <div className="grid w-full flex-1 gap-[1.5vmin]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {state.players.map((p, i) => {
          const ch = state.visible[p.id];
          const mine = p.id === state.youId;
          return (
            <div
              key={p.id}
              data-testid={mine ? 'showcase-self' : 'showcase-card'}
              className={`anim-pop flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-[3vmin] p-[1.5vmin] text-center ${mine ? 'bg-white/10 text-white ring-2 ring-dashed ring-white/30' : `${CARD_COLORS[i % CARD_COLORS.length]} text-ink`}`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="max-w-full truncate font-extrabold" style={{ fontSize: `${nameSize * 0.45}vmin` }}>
                {mine ? 'VOCÊ' : p.name}
              </div>
              <div className="font-display leading-[1.05] break-words" style={{ fontSize: `${ch ? Math.min(nameSize, parseFloat(fitSize(ch.name, nameSize * 1.3))) : nameSize}vmin` }}>
                {mine ? '???' : ch?.name ?? '…'}
              </div>
            </div>
          );
        })}
      </div>
    </Stage>
  );
}
