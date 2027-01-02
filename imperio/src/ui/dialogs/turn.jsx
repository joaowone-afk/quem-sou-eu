// Diálogos que o motor abre: compra, carta, leilão, investimento, dívida e proposta recebida.
import { useState } from 'react';
import { BOARD } from '../../engine/board.js';
import { CARDS } from '../../engine/cards.js';
import { INVESTMENTS, INVEST_AMOUNTS, RULES, money } from '../../engine/rules.js';
import { liquidationValue, loanAvailable } from '../../engine/finance.js';
import { current } from '../../engine/engine.js';
import { Avatar } from '../Avatar.jsx';
import { Icon } from '../Icon.jsx';
import { Button, Deed, Modal } from '../common.jsx';
import { PropertyManager, LoanControls } from './manage.jsx';

export function BuyDialog({ state, dispatch }) {
  const p = current(state);
  const { price, name } = BOARD[p.pos];
  const [raising, setRaising] = useState(false);
  const short = p.cash < price;
  return (
    <Modal
      title={`Comprar ${name}?`}
      footer={(
        <>
          <Button icon={state.config.auctionOnDecline ? 'Gavel' : 'X'} onClick={() => dispatch({ type: 'DECLINE', player: p.id })}>{state.config.auctionOnDecline ? 'Mandar a leilão' : 'Não comprar'}</Button>
          <Button kind="primary" icon="KeyRound" disabled={short} onClick={() => dispatch({ type: 'BUY', player: p.id })}>Comprar por {money(price)}</Button>
        </>
      )}
    >
      <Deed state={state} index={p.pos} />
      <p className="line"><span>Seu saldo</span><b>{money(p.cash)}</b></p>
      <p className="line"><span>{short ? 'Faltam' : 'Depois da compra'}</span><b className={short ? 'bad' : ''}>{money(Math.abs(p.cash - price))}</b></p>
      {short && !raising && <Button icon="HandCoins" onClick={() => setRaising(true)}>Levantar dinheiro</Button>}
      {raising && <><LoanControls state={state} pid={p.id} dispatch={dispatch} /><PropertyManager state={state} pid={p.id} dispatch={dispatch} raiseOnly /></>}
    </Modal>
  );
}

const DECKS = { sorte: ['Sorte', '#17b26a', 'Clover'], azar: ['Azar', '#e5392f', 'CloudLightning'], evento: ['Evento', '#f2711c', 'Newspaper'] };
export function CardDialog({ state, dispatch }) {
  const p = current(state);
  const card = CARDS[state.card.deck][state.card.index];
  const [label, color, icon] = DECKS[state.card.deck];
  return (
    <Modal className="card-modal" title={`${p.name} tirou uma carta`}>
      <div className="flip"><div className="flip-in">
        <div className="flip-back" style={{ background: color }}><Icon name={icon} size={92} /><b>{label}</b></div>
        <div className="flip-front" style={{ borderColor: color }}>
          <span className="tag" style={{ background: color }}>{label}</span>
          <Icon name={icon} size={60} style={{ color }} />
          <h3>{card.title}</h3><p>{card.text}</p>
        </div>
      </div></div>
      {p.ai ? <p className="center">{p.name} está lendo a carta…</p> : <Button kind="primary" icon="Check" onClick={() => dispatch({ type: 'ACK_CARD', player: p.id })}>Continuar</Button>}
    </Modal>
  );
}

export function AuctionDialog({ state, actor, dispatch }) {
  const a = state.auction;
  const min = a.bid + RULES.auctionStep;
  const steps = [100, 500, 1000];
  return (
    <Modal title="Leilão" tone="#f2711c">
      <div className="auction">
        <Deed state={state} index={a.prop} />
        <div>
          <p className="big-bid">{a.bidder === null ? 'Sem lances' : money(a.bid)}<small>{a.bidder === null ? `Lance mínimo: ${money(min)}` : `Lance de ${state.players[a.bidder].name}`}</small></p>
          <ul className="bidders">
            {state.players.filter((p) => !p.bankrupt).map((p) => (
              <li key={p.id} className={`${a.active.includes(p.id) ? '' : 'out'} ${p.id === actor.id ? 'now' : ''}`}>
                <Avatar character={p.character} color={p.color} size={34} /><span>{p.name}<small>{a.active.includes(p.id) ? money(p.cash) : 'Desistiu'}</small></span>
                {a.bidder === p.id && <Icon name="Gavel" />}
              </li>
            ))}
          </ul>
          {actor.ai ? <p className="center">{actor.name} está pensando…</p> : (
            <>
              <p className="center"><b>{actor.name}</b>, qual é o seu lance?</p>
              <div className="row">
                {steps.map((n) => <Button key={n} kind="gold" disabled={a.bid + n > actor.cash} onClick={() => dispatch({ type: 'BID', player: actor.id, amount: a.bid + n })}>{money(a.bid + n)}</Button>)}
              </div>
              <Button icon="X" onClick={() => dispatch({ type: 'PASS', player: actor.id })}>Sair do leilão</Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function InvestDialog({ state, dispatch }) {
  const p = current(state);
  const [amount, setAmount] = useState(INVEST_AMOUNTS[0]);
  return (
    <Modal title="Oportunidade de investimento" tone="#2477d4" footer={<Button onClick={() => dispatch({ type: 'SKIP_INVEST', player: p.id })}>Não investir agora</Button>}>
      <p>Quanto você quer aplicar? Seu saldo é {money(p.cash)}.</p>
      <div className="segmented" role="group" aria-label="Valor">
        {INVEST_AMOUNTS.map((n) => <button type="button" key={n} aria-pressed={n === amount} disabled={n > p.cash} onClick={() => setAmount(n)}>{money(n)}</button>)}
      </div>
      <div className="products">
        {Object.entries(INVESTMENTS).map(([kind, product]) => (
          <button type="button" key={kind} className={`product ${kind}`} disabled={amount > p.cash} onClick={() => dispatch({ type: 'INVEST', player: p.id, kind, amount })}>
            <Icon name={{ fixa: 'Landmark', acoes: 'TrendingUp', startup: 'Cpu' }[kind]} size={30} />
            <b>{product.name}</b><small>{product.risk}</small><span>{product.text}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

export function DebtDialog({ state, actor, dispatch }) {
  const debt = state.debts[0];
  const [sure, setSure] = useState(false);
  const missing = debt.amount - actor.cash;
  const reachable = liquidationValue(state, actor.id) + loanAvailable(state, actor.id) >= debt.amount;
  return (
    <Modal
      title={`${actor.name}, você precisa de dinheiro`}
      tone="#e5392f"
      footer={(
        <>
          {sure
            ? <Button kind="danger" onClick={() => dispatch({ type: 'BANKRUPT', player: actor.id })}>Confirmar falência e sair do jogo</Button>
            : <Button onClick={() => setSure(true)}>Declarar falência</Button>}
          <Button kind="primary" icon="Banknote" disabled={missing > 0} onClick={() => dispatch({ type: 'PAY_DEBT', player: actor.id })}>Pagar {money(debt.amount)}</Button>
        </>
      )}
    >
      <p>{debt.reason}: <b>{money(debt.amount)}</b> para {debt.creditor === null ? 'o banco' : state.players[debt.creditor].name}.</p>
      <p className="line"><span>Seu saldo</span><b>{money(actor.cash)}</b></p>
      {missing > 0 && <p className="line"><span>Ainda faltam</span><b className="bad">{money(missing)}</b></p>}
      {!reachable && <p className="warn">Mesmo vendendo tudo, não dá para cobrir esta dívida.</p>}
      <LoanControls state={state} pid={actor.id} dispatch={dispatch} />
      <PropertyManager state={state} pid={actor.id} dispatch={dispatch} raiseOnly />
    </Modal>
  );
}

function TradeSide({ title, props, cash, immunity, other }) {
  const empty = !props.length && !cash && !immunity;
  return (
    <div className="trade-side">
      <h3>{title}</h3>
      <ul>
        {props.map((i) => <PropLine key={i} index={i} />)}
        {cash > 0 && <li><Icon name="Banknote" /> {money(cash)}</li>}
        {immunity > 0 && <li><Icon name="Handshake" /> Isenção de aluguel de {other} por {immunity} {immunity === 1 ? 'rodada' : 'rodadas'}</li>}
        {empty && <li>Nada</li>}
      </ul>
    </div>
  );
}
const PropLine = ({ index }) => <li><Icon name="KeyRound" /> {BOARD[index].name} ({money(BOARD[index].price)})</li>;

export function OfferDialog({ state, dispatch, onCounter }) {
  const t = state.trade;
  const from = state.players[t.from]; const to = state.players[t.to];
  const act = (type) => () => dispatch({ type, player: to.id });
  return (
    <Modal
      title={`Proposta de ${from.name} para ${to.name}`}
      footer={to.ai ? null : (
        <>
          <Button icon="X" onClick={act('REJECT')}>Recusar</Button>
          <Button kind="gold" icon="RotateCcw" disabled={t.counters >= 4} onClick={onCounter}>Contraproposta</Button>
          <Button kind="primary" icon="Check" onClick={act('ACCEPT')}>Aceitar</Button>
        </>
      )}
    >
      <div className="trade-faces"><Avatar character={from.character} color={from.color} size={64} /><Icon name="Handshake" size={36} /><Avatar character={to.character} color={to.color} size={64} /></div>
      <div className="trade-grid">
        <TradeSide title={`${to.name} recebe`} props={t.give} cash={t.giveCash} immunity={t.giveImmunity} other={from.name} />
        <TradeSide title={`${to.name} entrega`} props={t.get} cash={t.getCash} immunity={t.getImmunity} other={to.name} />
      </div>
      {to.ai && <p className="center">{to.name} está avaliando…</p>}
    </Modal>
  );
}
