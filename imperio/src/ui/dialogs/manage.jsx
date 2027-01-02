// Gestão: propriedades, banco, negociação e detalhes de jogadores.
import { useState } from 'react';
import { BOARD, GROUPS, groupMembers, levelName, buildCost } from '../../engine/board.js';
import { RULES, money } from '../../engine/rules.js';
import { why, ownedBy, assetsOf, rentOf, saleValue, mortgageValue, unmortgageCost, buildingRefund, loanAvailable, loanLimit } from '../../engine/finance.js';
import { tradeProblem } from '../../engine/engine.js';
import { Avatar } from '../Avatar.jsx';
import { Icon } from '../Icon.jsx';
import { Button, Deed, Modal } from '../common.jsx';

/** Lista as propriedades com as operações possíveis. Botão bloqueado explica o motivo. */
export function PropertyManager({ state, pid, dispatch, raiseOnly = false, readOnly = false, onDeed }) {
  const mine = ownedBy(state, pid);
  if (!mine.length) return <p className="empty">Nenhuma propriedade por enquanto.</p>;
  const Op = ({ type, i, reason, children }) => (
    <button type="button" className="mini" disabled={!!reason} title={reason || undefined} onClick={() => dispatch({ type, player: pid, prop: i })}>{children}</button>
  );
  return (
    <div className="holdings-list">
      {Object.entries(GROUPS).map(([g, group]) => {
        const list = groupMembers(g).filter((i) => mine.includes(i));
        if (!list.length) return null;
        const total = groupMembers(g).length;
        const note = !raiseOnly && !readOnly && list.length === total ? why.build(state, pid, list.find((i) => !why.build(state, pid, i)) ?? list[0]) : null;
        return (
          <section key={g}>
            <h3><i style={{ background: group.color }}><Icon name={group.icon} size={16} /></i>{group.name}<small>{list.length === total ? 'Completa' : `${list.length} de ${total}`}</small></h3>
            {note && <p className="hint">{note}</p>}
            {list.map((i) => {
              const prop = state.props[i];
              return (
                <div className="holding" key={i}>
                  <div>
                    {onDeed ? <button type="button" className="link" onClick={() => onDeed(i)}>{BOARD[i].name}</button> : <b>{BOARD[i].name}</b>}
                    <small>{prop.mortgaged ? 'Hipotecada, sem aluguel' : `${levelName(i, prop.level)}. Aluguel ${money(rentOf(state, i))}`}</small>
                  </div>
                  {!readOnly && (
                    <div className="ops">
                      {!raiseOnly && !prop.mortgaged && <Op type="BUILD" i={i} reason={why.build(state, pid, i)}>Construir {money(buildCost(i))}</Op>}
                      {prop.level > 0 && <Op type="SELL_BUILDING" i={i} reason={why.sellBuilding(state, pid, i)}>Vender obra +{money(buildingRefund(i))}</Op>}
                      {prop.mortgaged
                        ? !raiseOnly && <Op type="UNMORTGAGE" i={i} reason={why.unmortgage(state, pid, i)}>Quitar {money(unmortgageCost(i))}</Op>
                        : <Op type="MORTGAGE" i={i} reason={why.mortgage(state, pid, i)}>Hipotecar +{money(mortgageValue(i))}</Op>}
                      <Op type="SELL_PROPERTY" i={i} reason={why.sellProperty(state, pid, i)}>Vender +{money(saleValue(state, i))}</Op>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

export function PortfolioDialog({ state, pid, canAct, dispatch, onClose, onDeed }) {
  const p = state.players[pid];
  const a = assetsOf(state, pid);
  const deals = state.deals.filter((d) => d.owner === pid || d.guest === pid);
  return (
    <Modal title={`Império de ${p.name}`} onClose={onClose} className="wide">
      <div className="summary">
        {[['Dinheiro', a.cash], ['Propriedades', a.properties], ['Construções', a.buildings], ['Renda fixa', a.invested], ['Dívida', -a.loan], ['Patrimônio', a.total]].map(([k, v]) => <div key={k}><small>{k}</small><b>{money(v)}</b></div>)}
      </div>
      {p.jailCards > 0 && <p className="hint">Habeas corpus guardados: {p.jailCards}</p>}
      {deals.map((d, k) => <p className="hint" key={k}>{state.players[d.guest].name} não paga aluguel a {state.players[d.owner].name} até a rodada {d.until}.</p>)}
      {!canAct && !p.ai && !p.bankrupt && <p className="hint">Construir, hipotecar e vender ficam liberados no seu turno, antes de lançar os dados ou antes de encerrar.</p>}
      <PropertyManager state={state} pid={pid} dispatch={dispatch} readOnly={!canAct} onDeed={onDeed} />
    </Modal>
  );
}

export function DeedDialog({ state, index, onClose }) {
  return <Modal title="Escritura" onClose={onClose}><Deed state={state} index={index} /></Modal>;
}

const SPACE_TEXT = {
  partida: 'Ao passar ou parar aqui, você recebe R$ 2.000. Também é quando a renda fixa é resgatada e os juros do empréstimo são cobrados.',
  sorte: 'Tire uma carta: dinheiro, bônus ou uma oportunidade.',
  azar: 'Tire uma carta: multas, despesas e imprevistos.',
  evento: 'Tire uma carta que pode mudar o jogo para todos.',
  imposto: 'Pague R$ 2.000 ao banco.',
  prisao: 'Quem só está passando não sofre nada. Preso, você sai com uma dupla, com R$ 500 de fiança ou com um habeas corpus.',
  leilao: 'Uma propriedade livre é sorteada e disputada entre todos.',
  investimento: 'Aplique em renda fixa, ações ou em uma startup.',
  detido: 'Você vai direto para a prisão, sem passar pela Partida.',
};
export function SpaceDialog({ index, onClose }) {
  const s = BOARD[index];
  return <Modal title={s.name} tone={s.color} onClose={onClose}><div className="space-info"><Icon name={s.icon} size={64} style={{ color: s.color }} /><p>{SPACE_TEXT[s.type]}</p></div></Modal>;
}

export function LoanControls({ state, pid, dispatch, repay = false }) {
  const p = state.players[pid];
  const available = loanAvailable(state, pid);
  const options = [1000, 2000, 5000].filter((n) => n <= available);
  return (
    <div className="loan">
      <h3><Icon name="HandCoins" /> Empréstimo</h3>
      <p>Dívida: <b>{money(p.loan)}</b>. Limite: {money(loanLimit(state, pid))}. Juros de 10% a cada volta.</p>
      <div className="row">
        {options.map((n) => <button type="button" className="mini" key={n} onClick={() => dispatch({ type: 'LOAN', player: pid, amount: n })}>Pegar {money(n)}</button>)}
        {!options.length && <small>Sem crédito disponível.</small>}
        {repay && p.loan > 0 && <button type="button" className="mini" disabled={p.cash < 1000} onClick={() => dispatch({ type: 'REPAY', player: pid, amount: 1000 })}>Pagar {money(1000)}</button>}
        {repay && p.loan > 1000 && <button type="button" className="mini" disabled={p.cash < p.loan} onClick={() => dispatch({ type: 'REPAY', player: pid, amount: p.loan })}>Quitar tudo</button>}
      </div>
    </div>
  );
}

export function BankDialog({ state, pid, canAct, dispatch, onClose }) {
  const who = (id) => (id === null ? 'Banco' : state.players[id].name);
  const [all, setAll] = useState(false);
  const rows = state.ledger.filter((l) => all || l.from === pid || l.to === pid).slice(-60).reverse();
  return (
    <Modal title="Banco Império" onClose={onClose} className="wide">
      <p className="line"><span>Saldo de {state.players[pid].name}</span><b>{money(state.players[pid].cash)}</b></p>
      {canAct ? <LoanControls state={state} pid={pid} dispatch={dispatch} repay /> : <p className="hint">Empréstimos ficam liberados no seu turno.</p>}
      <h3>Extrato</h3>
      <label className="check"><input type="checkbox" id="extrato-todos" checked={all} onChange={(e) => setAll(e.target.checked)} /> Mostrar todos os jogadores</label>
      {!rows.length && <p className="empty">Nenhuma movimentação ainda.</p>}
      <ul className="ledger">
        {rows.map((l, k) => {
          const plus = l.to === pid; const mine = plus || l.from === pid;
          return <li key={k}><span>{l.reason}<small>Rodada {l.round}. {who(l.from)} → {who(l.to)}</small></span><b className={mine ? (plus ? 'good' : 'bad') : ''}>{mine && !plus ? '−' : ''}{money(l.amount)}</b></li>;
        })}
      </ul>
    </Modal>
  );
}

function OfferColumn({ state, pid, title, picked, toggle, cash, setCash, immunity, setImmunity, other, id }) {
  const p = state.players[pid];
  return (
    <div className="trade-side">
      <h3>{title}</h3>
      <div className="pick">
        {ownedBy(state, pid).map((i) => {
          const reason = why.trade(state, pid, i);
          return (
            <label key={i} className="check" title={reason || undefined}>
              <input type="checkbox" disabled={!!reason} checked={picked.includes(i)} onChange={() => toggle(i)} />
              <i style={{ background: GROUPS[BOARD[i].group].color }} />
              <span>{BOARD[i].name}<small>{reason ? 'Tem construções' : `${money(BOARD[i].price)}${state.props[i].mortgaged ? ', hipotecada' : ''}`}</small></span>
            </label>
          );
        })}
        {!ownedBy(state, pid).length && <small>Sem propriedades.</small>}
      </div>
      <label className="field" htmlFor={`${id}-cash`}>Dinheiro (até {money(p.cash)})
        <input id={`${id}-cash`} type="number" inputMode="numeric" min="0" max={p.cash} step="100" value={cash} onChange={(e) => setCash(e.target.value)} />
      </label>
      <label className="field" htmlFor={`${id}-immunity`}>Isenção de aluguel para {other}
        <select id={`${id}-immunity`} value={immunity} onChange={(e) => setImmunity(Number(e.target.value))}>
          {[0, 1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n ? `${n} ${n === 1 ? 'rodada' : 'rodadas'}` : 'Sem isenção'}</option>)}
        </select>
      </label>
    </div>
  );
}

/** Monta uma proposta ou, com `counterOf`, uma contraproposta já invertida. */
export function TradeDialog({ state, pid, dispatch, onClose, counterOf }) {
  const me = state.players[pid];
  const partners = state.players.filter((p) => !p.bankrupt && p.id !== pid);
  const c = counterOf;
  const [to, setTo] = useState(c ? c.from : partners[0].id);
  const [give, setGive] = useState(c ? c.get : []);
  const [get, setGet] = useState(c ? c.give : []);
  const [giveCash, setGiveCash] = useState(c ? c.getCash : 0);
  const [getCash, setGetCash] = useState(c ? c.giveCash : 0);
  const [giveImmunity, setGiveImmunity] = useState(c ? c.getImmunity : 0);
  const [getImmunity, setGetImmunity] = useState(c ? c.giveImmunity : 0);
  const other = state.players[to];
  const toggle = (set) => (i) => set((list) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i]));
  const terms = { from: pid, to, give, get, giveCash: Number(giveCash), getCash: Number(getCash), giveImmunity, getImmunity };
  const problem = tradeProblem(state, terms) || (!c && state.tradesThisTurn >= RULES.maxTradesPerTurn ? 'Limite de propostas deste turno atingido.' : null);
  const send = () => { if (dispatch({ type: c ? 'COUNTER' : 'PROPOSE', player: pid, ...terms })) onClose(); };
  return (
    <Modal
      title={c ? 'Contraproposta' : 'Negociar'}
      onClose={onClose}
      className="wide"
      footer={<><span className="problem" role="status">{problem}</span><Button kind="primary" icon="Handshake" disabled={!!problem} onClick={send}>Enviar proposta</Button></>}
    >
      {!c && (
        <div className="partners" role="group" aria-label="Negociar com">
          {partners.map((p) => (
            <button type="button" key={p.id} aria-pressed={p.id === to} onClick={() => { setTo(p.id); setGet([]); setGetCash(0); }}>
              <Avatar character={p.character} color={p.color} size={40} />{p.name}
            </button>
          ))}
        </div>
      )}
      <div className="trade-grid">
        <OfferColumn id="give" title={`${me.name} entrega`} state={state} pid={pid} picked={give} toggle={toggle(setGive)} cash={giveCash} setCash={setGiveCash} immunity={giveImmunity} setImmunity={setGiveImmunity} other={other.name} />
        <OfferColumn id="get" title={`${other.name} entrega`} state={state} pid={to} picked={get} toggle={toggle(setGet)} cash={getCash} setCash={setGetCash} immunity={getImmunity} setImmunity={setGetImmunity} other={me.name} />
      </div>
    </Modal>
  );
}
