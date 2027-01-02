import { useMemo, useRef } from 'react';
import { createGame } from '../engine/engine.js';
import { COLORS, PAWNS } from '../engine/rules.js';
import { Board } from './Board.jsx';
import { Button } from './common.jsx';

function demoState() {
  const s = createGame({ seed: 5, players: PAWNS.map((pawn, i) => ({ name: 'Demo', pawn, color: COLORS[i], character: 'estela' })) });
  const set = (i, owner, level = 0) => Object.assign(s.props[i], { owner, level });
  [[1, 0, 5], [3, 0, 4], [6, 1, 2], [8, 1, 3], [9, 1, 2], [11, 2, 1], [16, 3, 4], [18, 3, 5], [19, 3, 4], [21, 4], [23, 4], [26, 5, 3], [27, 5, 3], [29, 5, 4], [31, 2], [34, 1], [37, 0, 5], [39, 0, 5], [5, 3, 1], [25, 3, 1]].forEach((a) => set(...a));
  s.players.forEach((p, i) => { p.pos = [0, 34, 38, 7, 28, 32][i]; });
  return s;
}

export function Menu({ settings, saved, onNew, onContinue, open }) {
  const api = useRef(null);
  const demo = useMemo(demoState, []);
  return (
    <main className="menu">
      <Board api={api} state={demo} settings={{ ...settings, view: '3d' }} demo />
      <div className="menu-card">
        <h1>IMPÉRIO<small>O Jogo dos Milionários</small></h1>
        <p>Compre, construa, negocie e leve os rivais à falência.</p>
        {saved && <Button kind="primary" icon="Play" onClick={onContinue}>Continuar (rodada {saved.round})</Button>}
        <Button kind={saved ? 'gold' : 'primary'} icon="Plus" onClick={onNew}>Nova partida</Button>
        <div className="row">
          <Button icon="GraduationCap" onClick={() => open('tutorial')}>Tutorial</Button>
          <Button icon="BookOpen" onClick={() => open('rules')}>Regras</Button>
          <Button icon="Settings" onClick={() => open('settings')}>Ajustes</Button>
        </div>
      </div>
    </main>
  );
}
