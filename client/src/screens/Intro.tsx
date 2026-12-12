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

/**
 * ETAPA 2 — apresentação geral de 10 s.
 * Cada celular mostra o PRÓPRIO personagem em letras gigantes: todos estão com o celular
 * na testa e leem o personagem dos outros. Ao fim, toca um sininho (ver GameEffects).
 */
export function Showcase() {
  const { state } = useRoom();
  const secs = useCountdown(state.phaseEndsAt, () => sfx.showcaseTick());
  return <ForeheadCard character={state.own} secs={secs} categories={state.categories} testId="showcase-name" />;
}

/** Tela de testa: nome gigante, alto contraste, contagem no canto. Usada na apresentação e na revelação. */
export function ForeheadCard({
  character,
  secs,
  categories,
  testId,
}: {
  character: { name: string; category: string } | null;
  secs: number;
  categories: { id: string; name: string }[];
  testId: string;
}) {
  return (
    <Stage tone="light">
      <div className="absolute right-[3vmin] top-[3vmin] grid h-[16vmin] w-[16vmin] place-items-center rounded-full bg-black font-display text-[10vmin] leading-none text-white">
        <span key={secs} className="anim-pop">{secs}</span>
      </div>
      <div className="absolute left-[3vmin] top-[3vmin] max-w-[70%] text-[3.5vmin] font-black uppercase tracking-widest text-black/50">
        {categories.find((c) => c.id === character?.category)?.name}
      </div>
      <div data-testid={testId} className="px-[4vmin] text-center font-display uppercase leading-[0.95] text-black" style={{ fontSize: character ? fitSize(character.name, 26) : '10vmin' }}>
        {character?.name ?? '…'}
      </div>
    </Stage>
  );
}
