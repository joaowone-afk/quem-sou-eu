import { useEffect, useRef } from 'react';
import { GROUPS, groupMembers, BOARD } from '../engine/board.js';
import { AI_LEVELS, money, RULES } from '../engine/rules.js';
import { netWorth } from '../engine/finance.js';
import { current } from '../engine/engine.js';
import { Avatar } from './Avatar.jsx';
import { Icon } from './Icon.jsx';
import { Button, Money } from './common.jsx';

/** Quadradinhos por categoria: mostra de relance o que cada um possui. */
function Holdings({ state, pid }) {
  return (
    <div className="holdings" aria-hidden="true">
      {Object.entries(GROUPS).map(([g, { color }]) => (
        <span key={g}>{groupMembers(g).map((i) => <i key={i} title={BOARD[i].name} style={state.props[i].owner === pid ? { background: color, opacity: state.props[i].mortgaged ? 0.45 : 1 } : undefined} />)}</span>
      ))}
    </div>
  );
}

export function PlayersPanel({ state, floats, onSelect }) {
  return (
    <section className="players" aria-label="Jogadores">
      {state.players.map((p) => (
        <button type="button" key={p.id} className={`player ${state.turn === p.id && state.phase !== 'over' ? 'active' : ''} ${p.bankrupt ? 'out' : ''}`} style={{ '--c': p.color }} onClick={() => onSelect(p.id)}>
          <Avatar character={p.character} color={p.color} size={50} />
          <span className="player-info">
            <span className="player-name">{p.name}{p.ai && <small>{AI_LEVELS[p.ai]}</small>}</span>
            {p.bankrupt ? <b>Faliu</b> : <b><Money value={p.cash} /></b>}
            {!p.bankrupt && <span className="worth">Patrimônio {money(netWorth(state, p.id))}</span>}
            {!p.bankrupt && <Holdings state={state} pid={p.id} />}
          </span>
          {p.jail > 0 && <span className="badge" title="Na prisão"><Icon name="Lock" size={15} /></span>}
          <span className="floats" aria-hidden="true">
            {floats.filter((f) => f.player === p.id).map((f) => <em key={f.id} className={f.amount > 0 ? 'up' : 'down'}>{f.amount > 0 ? '+' : ''}{money(f.amount)}</em>)}
          </span>
        </button>
      ))}
    </section>
  );
}

const LOG_ICON = { bom: 'TrendingUp', ruim: 'CloudLightning', compra: 'KeyRound', aluguel: 'Banknote', obra: 'Hammer', carta: 'Newspaper', troca: 'Handshake', leilao: 'Gavel', banco: 'Landmark', dado: 'Dices', fim: 'Trophy', inicio: 'Flag', investimento: 'HandCoins' };
export function LogList({ state, limit = Infinity }) {
  const entries = state.log.filter((l) => l.id <= limit).slice(-80).reverse();
  const top = useRef(null);
  const last = entries[0]?.id;
  useEffect(() => { top.current.scrollTop = 0; }, [last]);
  return (
    <ol className="log" ref={top}>
      {entries.map((l) => {
        const p = l.player === null ? null : state.players[l.player];
        return (
          <li key={l.id} className={l.kind}>
            <i style={{ background: p?.color || '#14213d' }}><Icon name={LOG_ICON[l.kind] || 'ArrowRight'} size={14} /></i>
            <span>{p && <b>{p.name} </b>}{l.text}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Hud({ state }) {
  const { maxRounds } = state.config;
  return (
    <div className="hud">
      <span><Icon name="Hourglass" size={16} /><span className="plain">Rodada <b>{state.round}</b>{maxRounds ? ` / ${maxRounds}` : ''}</span></span>
      {state.market && <span className={state.market.mult > 1 ? 'hot' : 'cold'}>{state.market.label}: aluguéis {state.market.mult > 1 ? '+50%' : '−50%'} até a rodada {state.market.until}</span>}
    </div>
  );
}

export function ActionBar({ state, actor, busy, dispatch, open }) {
  const p = current(state);
  const mine = !actor.ai && !busy && !state.trade && !state.debts.length;
  const send = (type) => () => dispatch({ type, player: p.id });
  const managing = mine && (state.phase === 'roll' || state.phase === 'end');
  let main;
  if (state.phase === 'over') main = <Button kind="primary" icon="Trophy" onClick={() => open('results')}>Ver resultado</Button>;
  else if (actor.ai) main = <p className="thinking"><Avatar character={actor.character} color={actor.color} size={36} /><span>{actor.name} está jogando<i /><i /><i /></span></p>;
  else if (!managing) main = <p className="thinking">{busy ? 'Movendo…' : 'Aguardando sua decisão'}</p>;
  else if (state.phase === 'end') main = <Button kind="primary" icon="ArrowRight" onClick={send('END_TURN')}>Encerrar turno</Button>;
  else if (p.jail) {
    main = (
      <>
        <Button kind="primary" icon="Dices" onClick={send('ROLL')}>Tentar dupla ({p.jail}/{RULES.maxJailTurns})</Button>
        <Button kind="gold" icon="Banknote" disabled={p.cash < RULES.jailFine} onClick={send('PAY_JAIL')}>Pagar R$ 500</Button>
        {p.jailCards > 0 && <Button kind="gold" icon="KeyRound" onClick={send('USE_JAIL_CARD')}>Habeas corpus</Button>}
      </>
    );
  } else main = <Button kind="primary" icon="Dices" onClick={send('ROLL')}>{state.doubles ? 'Dupla! Jogar de novo' : 'Lançar dados'}</Button>;
  return (
    <nav className="actions" aria-label="Ações">
      <div className="main-actions">{main}</div>
      <div className="side-actions">
        <Button icon="Briefcase" onClick={() => open('portfolio')}>Propriedades</Button>
        <Button icon="Handshake" disabled={!managing} onClick={() => open('trade')}>Negociar</Button>
        <Button icon="Landmark" onClick={() => open('bank')}>Banco</Button>
      </div>
    </nav>
  );
}
