import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyAction, canPass, claimableRoutes, paymentOptions, ticketDone, CARD_NAMES } from '../game/engine';
import { botAction } from '../game/bot';
import { ROUTES, ROUTE_POINTS, routeName } from '../game/map';
import { TICKETS } from '../game/tickets';
import { ALL_CARDS, type Action, type Card, type GameState } from '../game/types';
import { Board } from './Board';
import { Help, Modal } from './common';
import { Final } from './Final';
import { HandView, LogList, Market, Mini, PlayersPanel, RoutePanel, TicketChooser, TicketList } from './panels';
import { sfx } from './sound';
import { saveGame, type Prefs } from './storage';
import { Wagon } from './theme';

interface Props {
  initial: GameState;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
  onReplay: () => void;
  onExit: () => void;
}

const LOCK_MS = 380; // ignora toques repetidos enquanto a carta ainda está voando
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Faz um clone da carta voar de um ponto a outro da tela. */
function fly(node: Element | null | undefined, from: DOMRect | undefined, to: DOMRect | undefined) {
  if (!node || !from || !to || calm()) return;
  const el = node.cloneNode(true) as HTMLElement;
  el.classList.add('flying');
  Object.assign(el.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.appendChild(el);
  const dx = to.left + to.width / 2 - from.left - from.width / 2;
  const dy = to.top + to.height / 2 - from.top - from.height / 2;
  el.animate(
    [{ transform: 'none' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 50}px) scale(1.25) rotate(-6deg)` }, { transform: `translate(${dx}px, ${dy}px) scale(.8)`, opacity: 0.7 }],
    { duration: 480, easing: 'cubic-bezier(.3,.1,.2,1)' },
  ).onfinish = () => el.remove();
}

const $ = (sel: string) => document.querySelector(sel);

export function Game({ initial, prefs, onPrefs, onReplay, onExit }: Props) {
  const [game, setGame] = useState(initial);
  const ref = useRef(initial);
  const humans = useMemo(() => initial.players.flatMap((p, i) => (p.isBot ? [] : [i])), [initial]);
  const shared = humans.length > 1;
  /** de quem são as cartas visíveis agora; null = tudo escondido */
  const [viewer, setViewer] = useState<number | null>(shared || !humans.length ? null : humans[0]);
  /** resumo do turno que acabou, enquanto a pessoa não passa o aparelho */
  const [summary, setSummary] = useState<{ text: string; cards: Card[] } | null>(null);
  const drawn = useRef<Card[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [focusRoute, setFocusRoute] = useState<number | null>(null);
  const [focusTicket, setFocusTicket] = useState<number | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string; bad?: boolean } | null>(null);
  const [dialog, setDialog] = useState<'menu' | 'help' | 'routes' | null>(null);
  const [sheet, setSheet] = useState<'goals' | 'log' | null>(null);
  const [showFinal, setShowFinal] = useState(initial.phase === 'over');
  const locked = useRef(0);

  const over = game.phase === 'over';
  const actor = game.players[game.current];
  const myTurn = !over && !actor.isBot && viewer === game.current && !summary;
  const handoff = !over && shared && !actor.isBot && viewer === null;
  const say = useCallback((text: string, bad = false) => setToast({ id: Date.now() + Math.random(), text, bad }), []);

  const act = useCallback((action: Action) => {
    const before = ref.current;
    const who = before.current;
    const p = before.players[who];
    if (!p.isBot && performance.now() < locked.current) return;
    const result = applyAction(before, action, before.version);
    if (!result.ok) {
      say(result.error, true);
      sfx.error();
      return;
    }
    const next = result.state;
    const mine = !p.isBot;
    if (mine) locked.current = performance.now() + LOCK_MS;
    ref.current = next;
    setGame(next);
    saveGame(next);
    setFocusRoute(null);

    const ended = next.current !== who || next.phase === 'over' || next.turnNumber !== before.turnNumber;
    const gained = ALL_CARDS.flatMap((c) => Array<Card>(Math.max(0, next.players[who].hand[c] - p.hand[c])).fill(c));
    let text = '';

    if (action.type === 'drawDeck' || action.type === 'drawMarket') {
      sfx.card();
      drawn.current.push(...gained);
      const source = action.type === 'drawDeck' ? $('[data-deck] .card') : $(`[data-slot="${action.index}"] .card`);
      const clone = source?.cloneNode(true) as Element | undefined;
      const from = source?.getBoundingClientRect();
      requestAnimationFrame(() => {
        const stack = mine ? $(`[data-card="${gained[0]}"] .card`) : null;
        fly(stack ?? clone, from, (stack ?? $(mine ? '.hand' : `[data-player="${who}"]`))?.getBoundingClientRect());
      });
      if (mine && action.type === 'drawDeck') say(`Do baralho: ${CARD_NAMES[gained[0]]}`);
      text = 'Você comprou:';
    } else if (action.type === 'claim') {
      const r = ROUTES[action.routeId];
      sfx.claim(r.length);
      setFresh(r.id);
      setSelected(null);
      text = `${routeName(r)} é sua: +${ROUTE_POINTS[r.length]} pontos.`;
      if (!mine || !shared) say(mine ? text : `${p.name}: ${routeName(r)}, +${ROUTE_POINTS[r.length]}`);
      if (mine) {
        const completed = p.tickets.filter((t) => !ticketDone(before, who, t) && ticketDone(next, who, t));
        if (completed.length) {
          setTimeout(sfx.done, 700);
          text += ` Objetivo cumprido: +${completed.reduce((n, t) => n + TICKETS[t].points, 0)} no final!`;
          if (!shared) say(text);
        }
      }
    } else if (action.type === 'drawTickets' || action.type === 'keepTickets') {
      sfx.ticket();
      text = 'Objetivos guardados.';
    } else {
      text = 'Você passou a vez.';
    }

    if (before.finalTurns === null && next.finalTurns !== null) setTimeout(sfx.alert, 600);
    if (ended) {
      const cards = drawn.current;
      drawn.current = [];
      if (mine && shared && next.phase !== 'over') {
        if (before.phase === 'setup') setViewer(null);
        else setSummary({ text, cards });
      }
      if (!next.players[next.current].isBot && !shared && next.phase !== 'over') setTimeout(sfx.turn, 450);
    }
  }, [say, shared]);

  // bots
  const waiting = shared && viewer !== null;
  useEffect(() => {
    if (over || !actor.isBot || waiting || dialog === 'menu') return;
    const base = game.phase === 'setup' ? 250 : game.phase === 'turn' ? 1150 : 650;
    const t = setTimeout(() => act(botAction(ref.current)), prefs.fast ? base / 4 : base);
    return () => clearTimeout(t);
  }, [game.version, over, actor.isBot, waiting, dialog, prefs.fast, act, game.phase]);

  useEffect(() => {
    if (!over || showFinal) return;
    const t = setTimeout(() => { setShowFinal(true); sfx.win(); }, 1900);
    return () => clearTimeout(t);
  }, [over]); // só na hora em que a partida termina

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (fresh === null) return;
    const t = setTimeout(() => setFresh(null), 1700);
    return () => clearTimeout(t);
  }, [fresh]);

  const claimable = useMemo(
    () => (myTurn && game.phase === 'turn' ? claimableRoutes(game, game.current) : []),
    [game, myTurn],
  );
  const claimableIds = useMemo(() => new Set(claimable.map((r) => r.id)), [claimable]);
  // segunda via fechada em partidas de 2 ou 3
  const closed = useMemo(() => new Set(ROUTES.filter((r) =>
    game.players.length <= 3 && game.claimed[r.id] === undefined && r.twin !== null && game.claimed[r.twin] !== undefined).map((r) => r.id)), [game]);
  const targets = useMemo(() => new Set(viewer === null ? [] : game.players[viewer].tickets
    .filter((t) => !ticketDone(game, viewer, t)).flatMap((t) => [TICKETS[t].a, TICKETS[t].b])), [game, viewer]);
  const choosing = myTurn && game.offer.length > 0;
  const links = choosing ? game.offer.map((t) => TICKETS[t]) : viewer !== null && focusTicket !== null ? [TICKETS[focusTicket]] : [];

  const passDevice = () => {
    setViewer(null);
    setSummary(null);
    setSelected(null);
    setFocusTicket(null);
    setSheet(null);
  };

  let hint: string;
  if (over) hint = 'Fim de partida';
  else if (summary) hint = 'Turno encerrado';
  else if (!myTurn) hint = `Vez de ${actor.name}`;
  else if (choosing) hint = 'Escolha seus objetivos';
  else if (game.phase === 'drawing') hint = 'Compre a segunda carta';
  else hint = 'Sua vez de jogar';

  return (
    <div className="game" style={{ '--turn': actor.color } as React.CSSProperties}>
      <header className="top">
        <button className="menubtn" onClick={() => setDialog('menu')}>Menu</button>
        <div className="turn" key={`${game.current}${game.phase === 'over'}`} role="status"><Wagon color={actor.color} size={28} /><b>{hint}</b></div>
        {game.finalTurns !== null && !over && <div className="last">Última rodada: {game.finalTurns === 1 ? 'último turno' : `faltam ${game.finalTurns} turnos`}</div>}
        <button className="sound" aria-pressed={prefs.sound} onClick={() => onPrefs({ sound: !prefs.sound })}>Som {prefs.sound ? 'ligado' : 'desligado'}</button>
      </header>

      <div className="area-board">
        <Board game={game} claimable={claimableIds} closed={closed} selected={selected} fresh={fresh} targets={targets} links={links} focus={focusRoute}
          onPick={(id) => { setSelected(id); setSheet(null); }} />
        {myTurn && game.phase === 'turn' && (
          <button className="canclaim" disabled={!claimable.length} onClick={() => setDialog('routes')}>
            {claimable.length ? `Posso conquistar: ${claimable.length}` : 'Nenhuma rota ao alcance ainda'}
          </button>
        )}
        {toast && <div key={toast.id} className={`toast${toast.bad ? ' bad' : ''}`} role="alert">{toast.text}</div>}
        {selected !== null && (
          <RoutePanel key={selected} game={game} viewer={viewer} routeId={selected} myTurn={myTurn} onAct={act} onClose={() => setSelected(null)} />
        )}
      </div>

      <div className="area-players"><PlayersPanel game={game} /></div>

      <aside className={`area-side${sheet ? ` open show-${sheet}` : ''}`}>
        <button className="x" onClick={() => setSheet(null)} aria-label="Fechar">×</button>
        <section className="goals"><h3>Objetivos secretos</h3><TicketList game={game} viewer={viewer} focus={focusTicket} onFocus={(id) => { setFocusTicket(id); setSheet(null); }} /></section>
        <section className="history"><h3>Últimas jogadas</h3><LogList game={game} /></section>
      </aside>

      <div className="area-dock">
        {summary ? (
          <div className="summary">
            <p>{summary.text}</p>
            <div className="got">{summary.cards.map((c, i) => <Mini key={i} card={c} n={1} />)}</div>
            <button className="primary" onClick={passDevice}>Encerrar e passar a vez</button>
          </div>
        ) : choosing ? (
          <TicketChooser key={game.version} game={game} onKeep={(keep) => act({ type: 'keepTickets', keep })} />
        ) : (
          <div className="deal"><h3>Comprar</h3><Market game={game} enabled={myTurn} onAct={act} /></div>
        )}
        <div className="own">
          <h3>{viewer === null ? 'Mão' : shared ? `Mão de ${game.players[viewer].name}` : 'Sua mão'}</h3>
          <HandView player={viewer === null ? null : game.players[viewer]} />
        </div>
        <div className="tabs">
          <button onClick={() => setSheet('goals')}>Objetivos{viewer !== null && ` ${game.players[viewer].tickets.filter((t) => ticketDone(game, viewer, t)).length}/${game.players[viewer].tickets.length}`}</button>
          <button onClick={() => setSheet('log')}>Últimas jogadas</button>
        </div>
        {myTurn && canPass(game) && <button className="primary" onClick={() => act({ type: 'pass' })}>Sem jogadas: passar a vez</button>}
      </div>

      {handoff && (
        <div className="handoff" role="dialog" aria-modal="true" aria-label="Passe o aparelho" style={{ background: actor.color }}>
          <Wagon color={actor.color} size={150} />
          <p>Passe o aparelho para</p>
          <h2>{actor.name}</h2>
          {game.finalTurns !== null && <p>É o seu último turno.</p>}
          <button onClick={() => { setViewer(game.current); sfx.turn(); }}>Sou eu, mostrar minhas cartas</button>
        </div>
      )}

      {dialog === 'routes' && (
        <Modal title="Rotas que você pode conquistar" onClose={() => setDialog(null)}>
          <ul className="routelist">
            {[...claimable].sort((a, b) => b.length - a.length).map((r) => {
              const o = paymentOptions(actor.hand, r)[0];
              return (
                <li key={r.id}><button onClick={() => { setDialog(null); setSelected(r.id); setFocusRoute(r.id); }}>
                  <span>{routeName(r)}</span>{o.colorCards > 0 && <Mini card={o.color} n={o.colorCards} />}{o.locos > 0 && <Mini card="loco" n={o.locos} />}<b>+{ROUTE_POINTS[r.length]}</b>
                </button></li>
              );
            })}
          </ul>
        </Modal>
      )}
      {dialog === 'help' && <Help onClose={() => setDialog(null)} />}
      {dialog === 'menu' && (
        <Modal title="Partida pausada" onClose={() => setDialog(null)}>
          <div className="stacked">
            <button className="primary" onClick={() => setDialog(null)}>Voltar ao jogo</button>
            <button onClick={() => setDialog('help')}>Como jogar</button>
            <button aria-pressed={prefs.fast} onClick={() => onPrefs({ fast: !prefs.fast })}>Velocidade dos bots: {prefs.fast ? 'rápida' : 'normal'}</button>
            <button aria-pressed={prefs.sound} onClick={() => onPrefs({ sound: !prefs.sound })}>Som: {prefs.sound ? 'ligado' : 'desligado'}</button>
            <button onClick={onExit}>Sair para o menu inicial</button>
            <p>A partida fica salva neste aparelho para continuar depois.</p>
          </div>
        </Modal>
      )}
      {over && !showFinal && <div className="ending">Fim de partida!</div>}
      {over && showFinal && <Final game={game} onReplay={onReplay} onExit={onExit} onBoard={() => setShowFinal(false)} />}
      {over && !showFinal && <button className="primary backfinal" onClick={() => setShowFinal(true)}>Ver resultado</button>}
    </div>
  );
}

