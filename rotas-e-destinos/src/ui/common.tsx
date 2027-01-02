import { useEffect, useRef, type ReactNode } from 'react';
import { ROUTE_POINTS } from '../game/map';
import { LONGEST_BONUS, WAGONS } from '../game/engine';

export function Modal({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); before?.focus?.(); };
  }, []);
  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header><h2>{title}</h2><button className="x" onClick={onClose} aria-label="Fechar">×</button></header>
        {children}
      </div>
    </div>
  );
}

export function Confetti() {
  const colors = ['#ff5a36', '#f5c81e', '#3f9aa1', '#ee7fb4', '#fff', '#3c9a4a'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 70 }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${((i * 53) % 300) / 100}s`,
          animationDuration: `${3 + ((i * 29) % 25) / 10}s`, width: 6 + (i % 4) * 2,
        }} />
      ))}
    </div>
  );
}

export function Help({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Como jogar" onClose={onClose} wide>
      <div className="help">
        <p>Ligue cidades com seus trens, cumpra objetivos secretos e some mais pontos. Na sua vez, faça <b>uma</b> destas ações:</p>
        <dl>
          <dt>Comprar cartas</dt>
          <dd>Pegue até duas, da mesa ou do baralho. Uma locomotiva aberta vale o turno inteiro. Três locomotivas abertas trocam a mesa.</dd>
          <dt>Conquistar uma rota</dt>
          <dd>Toque na rota e pague com cartas da cor dela, uma por espaço. Rotas cinzas aceitam qualquer cor, mas uma só. A locomotiva substitui qualquer carta.</dd>
          <dt>Comprar objetivos</dt>
          <dd>Receba três e fique com pelo menos um. Objetivo cumprido soma pontos; não cumprido, desconta.</dd>
        </dl>
        <table>
          <tbody>
            <tr><th>Espaços</th>{Object.keys(ROUTE_POINTS).map((k) => <td key={k}>{k}</td>)}</tr>
            <tr><th>Pontos</th>{Object.values(ROUTE_POINTS).map((v) => <td key={v}><b>{v}</b></td>)}</tr>
          </tbody>
        </table>
        <p><b>Rotas duplas:</b> ninguém ocupa as duas vias. Com 2 ou 3 jogadores, a segunda via fecha quando a primeira é ocupada.</p>
        <p><b>Fim:</b> cada um começa com {WAGONS} vagões. Quando alguém termina o turno com 2 ou menos, todos jogam mais uma vez, inclusive essa pessoa. A maior sequência contínua vale +{LONGEST_BONUS} pontos.</p>
        <p><b>No mapa:</b> arraste para mover e use a pinça ou a roda do mouse para aproximar. Rotas que você já pode pagar ficam acesas.</p>
      </div>
    </Modal>
  );
}
