import { useState } from 'react';
import { CARD_NAMES, handSize, minKeep, paymentOptions, routeBlockReason, ticketDone, ticketLabel, WAGONS } from '../game/engine';
import { BOARD, CITIES, ROUTE_POINTS, ROUTES, cityName, routeName } from '../game/map';
import { TICKETS } from '../game/tickets';
import { ALL_CARDS, type Action, type Card, type GameState, type Player } from '../game/types';
import { CARD_STYLE, CardBack, CardFace, Symbol, Wagon } from './theme';

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function PlayersPanel({ game }: { game: GameState }) {
  return (
    <ul className="players" aria-label="Jogadores">
      {game.players.map((p, i) => {
        const on = i === game.current && game.phase !== 'over';
        return (
          <li key={i} data-player={i} className={on ? 'on' : ''} style={{ '--pc': p.color } as React.CSSProperties} aria-current={on || undefined}>
            <Wagon color={p.color} size={32} />
            <div className="who"><b>{p.name}</b><span>{on ? 'Jogando agora' : p.isBot ? 'Bot' : 'Pessoa'}</span></div>
            <strong key={p.routePoints} className="score" title="Pontos de rota">{p.routePoints}<small> pts</small></strong>
            <div className="bar" title={`${WAGONS - p.wagons} vagões usados de ${WAGONS}`}><i style={{ width: `${(p.wagons / WAGONS) * 100}%` }} /></div>
            <div className="facts">
              <span className={p.wagons <= 8 ? 'low' : ''}><b>{p.wagons}</b><i>/{WAGONS}</i> vagões</span>
              <span className="used">{WAGONS - p.wagons} usados</span>
              <span><b>{handSize(p.hand)}</b> cartas</span>
              <span><b>{p.tickets.length}</b> obj.</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

interface MarketProps { game: GameState; enabled: boolean; onAct: (a: Action) => void }

export function Market({ game, enabled, onAct }: MarketProps) {
  const second = game.phase === 'drawing';
  const draw = enabled && (game.phase === 'turn' || second);
  const stock = game.deck.length + game.discard.length;
  return (
    <div className="market" aria-label="Cartas para comprar">
      {game.market.map((c, i) => (
        <button key={`${i}${c}`} data-slot={i} className="slot" disabled={!draw} aria-disabled={second && c === 'loco'}
          title={second && c === 'loco' ? 'Locomotiva aberta só como única compra' : CARD_NAMES[c]}
          aria-label={`Comprar ${CARD_NAMES[c]}`} onClick={() => onAct({ type: 'drawMarket', index: i })}>
          <CardFace card={c} />
        </button>
      ))}
      <button className="slot pile" data-deck disabled={!draw || !stock} onClick={() => onAct({ type: 'drawDeck' })}
        aria-label={`Comprar do baralho, ${game.deck.length} cartas`} title={`Baralho: ${game.deck.length}. Descarte: ${game.discard.length}.`}>
        <CardBack /><em>{game.deck.length}</em>
      </button>
      <button className="slot pile" data-tickets disabled={!enabled || game.phase !== 'turn' || !game.ticketDeck.length}
        onClick={() => onAct({ type: 'drawTickets' })} aria-label={`Comprar objetivos, ${game.ticketDeck.length} no baralho`} title="Comprar objetivos">
        <CardBack kind="ticket" /><em>{game.ticketDeck.length}</em>
      </button>
    </div>
  );
}

export function HandView({ player }: { player: Player | null }) {
  if (!player) return <div className="hand empty">Cartas escondidas</div>;
  const own = ALL_CARDS.filter((c) => player.hand[c] > 0);
  return (
    <div className="hand" aria-label="Suas cartas">
      {own.map((c) => (
        <div key={c} data-card={c} className="stack" title={`${CARD_NAMES[c]}: ${player.hand[c]}`}>
          <CardFace card={c} /><em key={player.hand[c]}>{player.hand[c]}</em>
        </div>
      ))}
      {!own.length && <span className="none">Você ficou sem cartas.</span>}
    </div>
  );
}

interface TicketListProps { game: GameState; viewer: number | null; focus: number | null; onFocus: (id: number | null) => void }

export function TicketList({ game, viewer, focus, onFocus }: TicketListProps) {
  if (viewer === null) return <p className="none">Objetivos escondidos até a vez de cada pessoa.</p>;
  const list = game.players[viewer].tickets;
  if (!list.length) return <p className="none">Você ainda não escolheu objetivos.</p>;
  return (
    <ul className="tickets">
      {list.map((id) => {
        const done = ticketDone(game, viewer, id);
        return (
          <li key={id}>
            <button className={done ? 'done' : ''} aria-pressed={focus === id} onClick={() => onFocus(focus === id ? null : id)} title="Mostrar no mapa">
              <span>{ticketLabel(id)}<small>{done ? 'Cumprido' : 'Em aberto'}</small></span><b>{done ? '✓ ' : ''}{TICKETS[id].points}</b>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function LogList({ game }: { game: GameState }) {
  return (
    <ol className="log" aria-label="Histórico">
      {[...game.log].reverse().map((l) => (
        <li key={l.n}><i style={{ background: l.player === null ? '#9fc3c4' : game.players[l.player].color }} />{l.text}</li>
      ))}
    </ol>
  );
}

interface RoutePanelProps { game: GameState; viewer: number | null; routeId: number; myTurn: boolean; onAct: (a: Action) => void; onClose: () => void }

export function RoutePanel({ game, viewer, routeId, myTurn, onAct, onClose }: RoutePanelProps) {
  const r = ROUTES[routeId];
  const owner = game.claimed[routeId];
  const blocked = viewer === null ? null : routeBlockReason(game, r, viewer);
  const options = viewer === null || blocked ? [] : paymentOptions(game.players[viewer].hand, r);
  const st = CARD_STYLE[r.color];
  let status: string;
  if (owner !== undefined) status = `Ocupada por ${game.players[owner].name}.`;
  else if (viewer === null) status = 'Disponível.';
  else if (blocked) status = blocked;
  else if (!options.length) status = r.color === 'gray' ? `Faltam cartas: junte ${r.length} de uma mesma cor.` : `Faltam cartas: junte ${r.length} de cor ${CARD_NAMES[r.color]}.`;
  else if (game.phase === 'drawing') status = 'Você já comprou uma carta; termine a compra.';
  else if (!myTurn) status = 'Espere a sua vez para conquistar.';
  else status = 'Escolha como pagar:';
  const ready = myTurn && game.phase === 'turn';
  // o painel abre do lado oposto ao da rota, para não cobri-la
  const [x, y] = [(CITIES[r.a].x + CITIES[r.b].x) / 2, (CITIES[r.a].y + CITIES[r.b].y) / 2];
  return (
    <div className={`routepanel ${x < BOARD.w / 2 ? 'right' : 'left'} ${y > BOARD.h / 2 ? 'up' : 'down'}`} role="dialog" aria-label={routeName(r)}>
      <button className="x" onClick={onClose} aria-label="Fechar">×</button>
      <h3>{routeName(r)}</h3>
      <div className="spec">
        <span className="chip" style={{ background: st.base, color: st.ink }}>{r.color === 'gray' ? 'Qualquer cor' : CARD_NAMES[r.color]}</span>
        <span><b>{r.length}</b> {r.length === 1 ? 'espaço' : 'espaços'}</span><span><b>+{ROUTE_POINTS[r.length]}</b> pts</span>
        {r.twin !== null && <span>Rota dupla</span>}
      </div>
      <p className={options.length && ready ? 'ok' : 'no'}>{status}</p>
      {ready && (
        <div className="pays">
          {options.map((o) => (
            <button key={`${o.color}${o.locos}`} aria-label={`Pagar com ${payText(o.color, o.colorCards, o.locos)}`}
              onClick={() => onAct({ type: 'claim', routeId, color: o.color, locos: o.locos })}>
              {o.colorCards > 0 && <Mini card={o.color} n={o.colorCards} />}{o.locos > 0 && <Mini card="loco" n={o.locos} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
const payText = (c: Card, n: number, l: number) => [n ? `${n} ${CARD_NAMES[c]}` : '', l ? plural(l, 'locomotiva', 'locomotivas') : ''].filter(Boolean).join(' e ');

export const Mini = ({ card, n }: { card: Card; n: number }) => (
  <span className={`mini ${card}`} style={{ background: CARD_STYLE[card].base, color: CARD_STYLE[card].ink }}>{n}<Symbol card={card} size={16} /></span>
);

interface ChooserProps { game: GameState; onKeep: (ids: number[]) => void }

export function TicketChooser({ game, onKeep }: ChooserProps) {
  const [keep, setKeep] = useState<number[]>([]);
  const min = minKeep(game);
  return (
    <div className="chooser" role="group" aria-label="Escolha seus objetivos">
      <div className="chooser-head">
        <h3>Escolha seus objetivos</h3>
        <p>Fique com pelo menos {min}. As linhas no mapa mostram cada um.</p>
      </div>
      <div className="offers">
        {game.offer.map((id) => {
          const t = TICKETS[id];
          const on = keep.includes(id);
          return (
            <button key={id} className="offer" aria-pressed={on} onClick={() => setKeep((k) => (on ? k.filter((x) => x !== id) : [...k, id]))}>
              <span>{cityName(t.a)} → {cityName(t.b)}</span><b>{t.points}</b><small>{on ? 'Vou ficar' : 'Devolver'}</small>
            </button>
          );
        })}
      </div>
      <button className="primary" disabled={keep.length < min} onClick={() => onKeep(keep)}>
        {keep.length < min ? `Escolha mais ${min - keep.length}` : `Ficar com ${keep.length}`}
      </button>
    </div>
  );
}
