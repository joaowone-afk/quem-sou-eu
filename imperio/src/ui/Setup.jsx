import { useState } from 'react';
import { AI_LEVELS, CHARACTERS, COLORS, COLOR_NAMES, PAWNS, PAWN_NAMES } from '../engine/rules.js';
import { Avatar } from './Avatar.jsx';
import { Icon } from './Icon.jsx';
import { Button } from './common.jsx';

const IDS = Object.keys(CHARACTERS);
const TYPES = { humano: 'Humano', ...Object.fromEntries(Object.entries(AI_LEVELS).map(([k, v]) => [k, `IA ${v.toLowerCase()}`])) };
const ROUNDS = [[15, '15'], [30, '30'], [50, '50'], [0, 'Sem limite']];
let key = 0;
const seat = (i, type) => ({ key: ++key, type, name: type === 'humano' ? 'Você' : CHARACTERS[IDS[i]].name, character: IDS[i], pawn: PAWNS[i], color: COLORS[i] });

export function Setup({ onBack, onStart }) {
  const [players, setPlayers] = useState(() => [seat(0, 'humano'), seat(1, 'normal'), seat(2, 'normal'), seat(3, 'dificil')]);
  const [maxRounds, setMaxRounds] = useState(30);
  const [auctionOnDecline, setAuction] = useState(true);

  // Personagem, peão e cor são exclusivos: escolher um ocupado faz a troca entre os dois jogadores.
  const change = (index, field, value) => setPlayers((list) => {
    const old = list[index];
    return list.map((p, i) => {
      if (i === index) {
        const next = { ...p, [field]: value };
        if (field === 'character' && Object.values(CHARACTERS).some((c) => c.name === p.name)) next.name = CHARACTERS[value].name;
        if (field === 'type' && p.name === 'Você' && value !== 'humano') next.name = CHARACTERS[p.character].name;
        return next;
      }
      if (['character', 'pawn', 'color'].includes(field) && p[field] === value) {
        const next = { ...p, [field]: old[field] };
        if (field === 'character' && p.name === CHARACTERS[value].name) next.name = CHARACTERS[old.character].name;
        return next;
      }
      return p;
    });
  });
  const add = () => setPlayers((list) => {
    const free = (field, all) => all.find((v) => !list.some((p) => p[field] === v));
    const character = free('character', IDS);
    return [...list, { key: ++key, type: 'normal', name: CHARACTERS[character].name, character, pawn: free('pawn', PAWNS), color: free('color', COLORS) }];
  });
  const names = players.map((p) => p.name.trim());
  const problem = names.some((n) => !n) ? 'Dê um nome a cada jogador.' : new Set(names.map((n) => n.toLowerCase())).size < names.length ? 'Os nomes precisam ser diferentes.' : null;
  const start = () => onStart({ players: players.map((p, i) => ({ name: names[i], character: p.character, pawn: p.pawn, color: p.color, ai: p.type === 'humano' ? false : p.type })), maxRounds, auctionOnDecline });

  return (
    <main className="setup">
      <header><Button icon="X" onClick={onBack}>Voltar</Button><h1>Quem vai jogar?</h1></header>
      <p>De 2 a 6 jogadores. Para jogar com amigos, marque mais de um como humano e passe o aparelho a cada turno.</p>
      <div className="seats">
        {players.map((p, i) => (
          <section className="seat" key={p.key} style={{ '--c': p.color }} aria-label={`Jogador ${i + 1}`}>
            <div className="seat-top">
              <Avatar character={p.character} color={p.color} size={84} />
              <div>
                <input id={`nome-${i}`} aria-label={`Nome do jogador ${i + 1}`} maxLength={14} value={p.name} onChange={(e) => change(i, 'name', e.target.value)} />
                <small>{CHARACTERS[p.character].bio}</small>
              </div>
              {players.length > 2 && <button type="button" className="close" aria-label={`Remover ${p.name}`} onClick={() => setPlayers((l) => l.filter((x) => x !== p))}><Icon name="Trash2" /></button>}
            </div>
            <div className="seat-fields">
              <label htmlFor={`tipo-${i}`}>Quem joga<select id={`tipo-${i}`} value={p.type} onChange={(e) => change(i, 'type', e.target.value)}>{Object.entries(TYPES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
              <label htmlFor={`pers-${i}`}>Personagem<select id={`pers-${i}`} value={p.character} onChange={(e) => change(i, 'character', e.target.value)}>{IDS.map((v) => <option key={v} value={v}>{CHARACTERS[v].name}</option>)}</select></label>
              <label htmlFor={`peao-${i}`}>Peão<select id={`peao-${i}`} value={p.pawn} onChange={(e) => change(i, 'pawn', e.target.value)}>{PAWNS.map((v) => <option key={v} value={v}>{PAWN_NAMES[v]}</option>)}</select></label>
            </div>
            <div className="swatches" role="group" aria-label="Cor">{COLORS.map((c, k) => <button type="button" key={c} aria-label={COLOR_NAMES[k]} aria-pressed={c === p.color} style={{ background: c }} onClick={() => change(i, 'color', c)} />)}</div>
          </section>
        ))}
        {players.length < 6 && <button type="button" className="seat add" onClick={add}><Icon name="Plus" size={34} />Adicionar jogador</button>}
      </div>
      <footer>
        <div className="setting"><span>Rodadas</span><div className="segmented" role="group" aria-label="Rodadas">{ROUNDS.map(([v, t]) => <button type="button" key={v} aria-pressed={v === maxRounds} onClick={() => setMaxRounds(v)}>{t}</button>)}</div></div>
        <label className="check"><input id="leilao-recusa" type="checkbox" checked={auctionOnDecline} onChange={(e) => setAuction(e.target.checked)} /> Leiloar propriedades recusadas</label>
        <span className="problem" role="status">{problem}</span>
        <Button kind="primary" icon="Play" disabled={!!problem} onClick={start}>Começar partida</Button>
      </footer>
    </main>
  );
}
