import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cardSrc } from '../lib/look';
import { play } from '../lib/sound';
import { Button, IconButton } from './ui';

interface GridProps { cards: string[]; numbered?: boolean; selected?: string | null; own?: string | null; onOpen: (i: number) => void }

/** Cartas em grade. Tocar em uma abre o visor, com a ilustração grande. */
export function CardGrid({ cards, numbered, selected, own, onOpen }: GridProps) {
  return (
    <ol className={`grid n${cards.length}`}>
      {cards.map((c, i) => (
        <li key={c} style={{ '--i': i } as CSSProperties}>
          <button type="button" className={`card${selected === c ? ' on' : ''}`} onClick={() => { play('page'); onOpen(i); }}
            aria-label={`Ver carta ${i + 1}${own === c ? ', a sua' : ''}${selected === c ? ', selecionada' : ''}`}>
            <img src={cardSrc(c)} alt="" draggable={false} />
            {numbered && <b className="num">{i + 1}</b>}
            {own === c && <span className="own">Sua</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

interface ViewerProps { cards: string[]; start: number; numbered?: boolean; own?: string | null; action?: (i: number) => string; onPick?: (card: string) => void; onClose: () => void }

/** Visor de cartas em tela cheia: desliza entre elas e, se houver ação, escolhe a que está no centro. */
export function CardViewer({ cards, start, numbered, own, action, onPick, onClose }: ViewerProps) {
  const dlg = useRef<HTMLDialogElement>(null), rail = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const go = (k: number, smooth = true) => { const el = rail.current!.children[k] as HTMLElement | undefined; if (el) rail.current!.scrollTo({ left: el.offsetLeft - (rail.current!.clientWidth - el.clientWidth) / 2, behavior: smooth ? 'smooth' : 'instant' }); };
  useEffect(() => { const d = dlg.current!; if (!d.open) d.showModal(); go(start, false); return () => d.close(); }, []);
  const onScroll = () => {
    const r = rail.current!, mid = r.scrollLeft + r.clientWidth / 2;
    const d = [...r.children].map((el) => Math.abs((el as HTMLElement).offsetLeft + el.clientWidth / 2 - mid));
    setI(d.indexOf(Math.min(...d)));
  };
  const mine = own === cards[i];
  return (
    <dialog ref={dlg} className="viewer" aria-label="Carta ampliada" onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); } }}>
      <header><span aria-live="polite">{numbered ? `Carta ${i + 1}` : `${i + 1} de ${cards.length}`}</span><IconButton icon="close" label="Fechar" onClick={onClose} /></header>
      <div className="rail" ref={rail} onScroll={onScroll}>
        {cards.map((c, k) => <div key={c} className={k === i ? 'slide on' : 'slide'} onClick={() => k !== i && go(k)}><img src={cardSrc(c)} alt={`Carta ${k + 1}`} draggable={false} />{numbered && <b className="num">{k + 1}</b>}</div>)}
      </div>
      <footer>
        <IconButton icon="back" label="Carta anterior" disabled={i === 0} onClick={() => go(i - 1)} />
        {onPick && action ? <Button disabled={mine} onClick={() => onPick(cards[i])}>{mine ? 'Esta carta é sua' : action(i)}</Button> : <Button kind="soft" onClick={onClose}>Voltar</Button>}
        <IconButton icon="next" label="Próxima carta" disabled={i === cards.length - 1} onClick={() => go(i + 1)} />
      </footer>
    </dialog>
  );
}
