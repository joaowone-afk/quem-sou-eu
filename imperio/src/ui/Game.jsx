import { useEffect, useRef, useState } from 'react';
import { BOARD } from '../engine/board.js';
import { actorId } from '../engine/engine.js';
import { Avatar } from './Avatar.jsx';
import { Board } from './Board.jsx';
import { Icon } from './Icon.jsx';
import { Modal } from './common.jsx';
import { ActionBar, Hud, LogList, PlayersPanel } from './panels.jsx';
import { useGame } from './useGame.js';
import { AuctionDialog, BuyDialog, CardDialog, DebtDialog, InvestDialog, OfferDialog } from './dialogs/turn.jsx';
import { BankDialog, DeedDialog, PortfolioDialog, SpaceDialog, TradeDialog } from './dialogs/manage.jsx';
import { ResultsDialog, RulesDialog, SettingsDialog, TutorialDialog } from './dialogs/info.jsx';

export function Game({ initial, settings, setSettings, onRestart, onQuit }) {
  const board = useRef(null);
  const [ready, setReady] = useState(false);
  const [modal, setModal] = useState(() => (settings.tutorialSeen ? null : { type: 'tutorial' }));
  const [deed, setDeed] = useState(null);
  const [results, setResults] = useState(false);
  const game = useGame(initial, { board, ready, paused: !!modal || deed !== null, speed: settings.speed });
  const { state, dispatch, busy, floats, flash, toast, logLimit } = game;

  const actor = state.players[actorId(state)];
  const humans = state.players.filter((p) => !p.ai && !p.bankrupt);
  const viewer = !actor.ai ? actor : humans[0] || state.players[state.turn];
  const canAct = !actor.ai && !busy && !state.trade && !state.debts.length && ['roll', 'end'].includes(state.phase);
  const ended = state.phase === 'over' && ready && !busy;
  useEffect(() => { // deixa a animação de falência terminar antes do ranking
    if (!ended) return undefined;
    const t = setTimeout(() => setResults(true), (state.result.reason === 'falencia' ? 2700 : 900) / Math.sqrt(settings.speed));
    return () => clearTimeout(t);
  }, [ended]); // eslint-disable-line

  // Diálogos do turno esperam o jogador fechar o que abriu por conta própria.
  const turnDialogs = ready && !busy && deed === null && (!modal || modal.type === 'counter');
  const open = (type, extra) => (type === 'results' ? setResults(true) : setModal({ type, ...extra }));
  const close = () => setModal(null);
  const showTile = (i) => setDeed(i);

  return (
    <main className="game">
      <Board api={board} state={state} settings={settings} onTile={showTile} onReady={() => setReady(true)} />
      <PlayersPanel state={state} floats={floats} onSelect={(pid) => open('portfolio', { pid })} />
      <aside className="side">
        <div className="tools">
          <Hud state={state} />
          <button type="button" className="tool only-small" aria-label="Histórico" onClick={() => open('log')}><Icon name="ScrollText" /></button>
          <button type="button" className="tool" aria-label="Recentralizar câmera" onClick={() => board.current.resetCamera()}><Icon name="Camera" /></button>
          <button type="button" className="tool" aria-label="Regras" onClick={() => open('rules')}><Icon name="BookOpen" /></button>
          <button type="button" className="tool" aria-label="Configurações" onClick={() => open('settings')}><Icon name="Settings" /></button>
        </div>
        <section className="history" aria-label="Histórico"><h2>Acontecimentos</h2><LogList state={state} limit={logLimit} /></section>
      </aside>
      <ActionBar state={state} actor={actor} busy={busy} dispatch={dispatch} open={open} />

      {flash && (
        <div key={flash.id} className={`flash ${flash.bankrupt ? 'bankrupt' : ''}`} role="status">
          {flash.player !== undefined ? <Avatar character={state.players[flash.player].character} color={state.players[flash.player].color} size={flash.bankrupt ? 96 : 60} /> : <Icon name={flash.icon} size={44} />}
          <div><b>{flash.title}</b>{flash.text && <span>{flash.text}</span>}</div>
        </div>
      )}
      {!ready && <p className="loading">Montando o tabuleiro…</p>}

      {turnDialogs && (
        <>
          {state.trade && <OfferDialog state={state} dispatch={dispatch} onCounter={() => open('counter')} />}
          {!state.trade && state.debts.length > 0 && !actor.ai && <DebtDialog key={state.debts[0].player} state={state} actor={actor} dispatch={dispatch} />}
          {!state.debts.length && !state.trade && (
            <>
              {state.phase === 'buy' && !actor.ai && <BuyDialog state={state} dispatch={dispatch} />}
              {state.phase === 'card' && <CardDialog state={state} dispatch={dispatch} />}
              {state.phase === 'auction' && <AuctionDialog state={state} actor={actor} dispatch={dispatch} />}
              {state.phase === 'invest' && !actor.ai && <InvestDialog state={state} dispatch={dispatch} />}
            </>
          )}
          {state.phase === 'over' && results && <ResultsDialog state={state} onClose={() => setResults(false)} onRestart={onRestart} onQuit={onQuit} />}
        </>
      )}

      {modal?.type === 'portfolio' && <PortfolioDialog state={state} pid={modal.pid ?? viewer.id} canAct={canAct && (modal.pid ?? viewer.id) === actor.id} dispatch={dispatch} onClose={close} onDeed={setDeed} />}
      {modal?.type === 'bank' && <BankDialog state={state} pid={viewer.id} canAct={canAct} dispatch={dispatch} onClose={close} />}
      {modal?.type === 'trade' && <TradeDialog state={state} pid={actor.id} dispatch={dispatch} onClose={close} />}
      {modal?.type === 'counter' && state.trade && <TradeDialog state={state} pid={state.trade.to} counterOf={state.trade} dispatch={dispatch} onClose={close} />}
      {modal?.type === 'rules' && <RulesDialog onClose={close} />}
      {modal?.type === 'log' && <Modal title="Acontecimentos" onClose={close}><LogList state={state} /></Modal>}
      {modal?.type === 'tutorial' && <TutorialDialog onClose={() => { setSettings({ ...settings, tutorialSeen: true }); close(); }} />}
      {modal?.type === 'settings' && <SettingsDialog settings={settings} onChange={setSettings} onClose={close} inGame={state.phase !== 'over'} onRestart={onRestart} onQuit={onQuit} onRules={() => open('rules')} onTutorial={() => open('tutorial')} />}
      {deed !== null && (BOARD[deed].type === 'propriedade' ? <DeedDialog state={state} index={deed} onClose={() => setDeed(null)} /> : <SpaceDialog index={deed} onClose={() => setDeed(null)} />)}
      {toast && <p className="toast" role="alert" key={toast.id}>{toast.text}</p>}
    </main>
  );
}
