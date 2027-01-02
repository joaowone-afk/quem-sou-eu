// Liga o motor à interface: despacha ações, anima o tabuleiro, move a IA e salva a partida.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apply, actorId, GameError } from '../engine/engine.js';
import { decide } from '../engine/ai.js';
import { BOARD } from '../engine/board.js';
import { money } from '../engine/rules.js';
import { saveGame, clearGame } from '../storage.js';
import { play } from '../audio/sound.js';

const THINK = { ROLL: 750, ACK_CARD: 2300, BUY: 900, DECLINE: 900, BID: 700, PASS: 600, END_TURN: 650, ACCEPT: 1300, REJECT: 1300, BUILD: 550, INVEST: 1200, BANKRUPT: 1400 };
const SOUND = { buy: 'buy', build: 'build', card: 'card', auction: 'auction', bid: 'bid', jail: 'jail', trade: 'trade', offer: 'trade', bankrupt: 'bankrupt', win: 'win', turn: 'turn', boost: 'gain', rejected: 'error' };

export function useGame(initial, { board, ready, paused, speed }) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [floats, setFloats] = useState([]);
  const [flash, setFlash] = useState(null);
  const [toast, setToast] = useState(null);
  const [logLimit, setLogLimit] = useState(Infinity);
  const live = useRef(state);
  const handled = useRef(-1);
  const ids = useRef(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const dispatch = useCallback((action) => {
    try {
      const next = apply(live.current, action);
      live.current = next;
      if (next.phase === 'over') clearGame(); else saveGame(next);
      setState(next);
      return true;
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      play('error');
      setToast({ id: ++ids.current, text: e.message });
      return false;
    }
  }, []);

  // Efeitos e animações de cada novo estado
  useEffect(() => {
    if (!ready || handled.current === state.seq) return;
    handled.current = state.seq;
    const scene = board.current;
    const name = (id) => state.players[id].name;
    const show = (data) => setFlash({ id: ++ids.current, ...data });
    const effects = () => {
      scene.sync(state);
      setLogLimit(Infinity);
      const sounds = new Set();
      for (const f of state.fx) {
        if (SOUND[f.kind]) sounds.add(SOUND[f.kind]);
        if (f.kind === 'money') {
          sounds.add(f.amount > 0 ? 'gain' : 'pay');
          const id = ++ids.current;
          setFloats((list) => [...list, { id, ...f }]);
          setTimeout(() => setFloats((list) => list.filter((x) => x.id !== id)), 1900);
          if (f.amount >= 1000) scene.coins(f.player);
        }
        if (f.kind === 'turn') show({ player: f.player, title: state.players[f.player].ai ? `Vez de ${name(f.player)}` : `${name(f.player)}, sua vez!` });
        if (f.kind === 'jail') show({ player: f.player, title: 'Preso!', text: `${name(f.player)} foi para a prisão.` });
        if (f.kind === 'boost') show({ icon: 'TrendingUp', title: 'Valorizou!', text: `${BOARD[f.prop].name}: aluguel +50%.` });
        if (f.kind === 'invest') show({ icon: 'Dices', title: f.back >= f.amount ? 'Lucro!' : 'Prejuízo', text: `Dado ${f.die}: ${money(f.amount)} viraram ${money(f.back)}.` });
        if (f.kind === 'trade') show({ icon: 'Handshake', title: 'Negócio fechado!', text: `${name(f.from)} e ${name(f.to)}` });
        if (f.kind === 'rejected') show({ icon: 'X', title: 'Proposta recusada', text: `${name(f.to)} não aceitou.` });
        if (f.kind === 'bankrupt') { show({ player: f.player, title: 'Falência!', text: `${name(f.player)} saiu do jogo.`, bankrupt: true }); scene.topple(f.player); }
      }
      if (sounds.has('buy') || sounds.has('build') || sounds.has('win') || sounds.has('bankrupt')) { sounds.delete('pay'); sounds.delete('gain'); }
      sounds.forEach(play);
    };
    (async () => {
      const rolled = state.fx.some((f) => f.kind === 'dice');
      const moving = state.phase === 'moving' && !state.debts.length;
      if (rolled || moving) setBusy(true);
      if (rolled) {
        const roll = state.log.findLast((l) => l.text.startsWith('tirou'));
        setLogLimit(roll ? roll.id - 1 : Infinity);
        play('dice');
        await scene.roll(state.dice);
        await new Promise((r) => setTimeout(r, 250 / scene.speed));
      }
      effects();
      if (moving) {
        const { from, to, steps, dir, jail } = state.move;
        if (jail) { play('jail'); await scene.jump(state.turn, to, true); } else await scene.walk(state.turn, from, steps, dir, () => play('step'));
        await new Promise((r) => setTimeout(r, 220 / scene.speed));
        scene.unfocus();
      }
      setBusy(false);
      if (moving && mounted.current && live.current.seq === state.seq) dispatch({ type: 'LAND' });
    })();
  }, [state, ready, board, dispatch]);

  // Jogadas do computador
  useEffect(() => {
    if (!ready || paused || busy || state.phase === 'over') return undefined;
    if (state.phase === 'moving' && !state.debts.length) return undefined;
    if (!state.players[actorId(state)].ai) return undefined;
    const action = decide(state);
    const timer = setTimeout(() => { if (live.current.seq === state.seq) dispatch(action); }, (THINK[action.type] || 600) / speed);
    return () => clearTimeout(timer);
  }, [state, ready, paused, busy, speed, dispatch]);

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), (flash.bankrupt ? 2600 : 1500) / Math.sqrt(speed));
    return () => clearTimeout(t);
  }, [flash, speed]);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  return { state, dispatch, busy, floats, flash, toast, logLimit };
}
