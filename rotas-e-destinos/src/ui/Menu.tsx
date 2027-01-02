import { useState } from 'react';
import type { GameState, PlayerConfig } from '../game/types';
import { Help } from './common';
import { loadSetup, saveSetup, type Prefs } from './storage';
import { PLAYER_COLORS, Wagon } from './theme';

const BOT_NAMES = ['Maquinista Iara', 'Chefe Otávio', 'Dona Estação', 'Barão do Trilho', 'Sinaleira Nina'];
const DEFAULT: PlayerConfig[] = PLAYER_COLORS.slice(0, 5).map((c, i) => ({
  name: i === 0 ? 'Jogador 1' : BOT_NAMES[i - 1], color: c.value, isBot: i > 0,
}));

function Poster() {
  const arches = Array.from({ length: 9 }, (_, i) => i * 100 - 40);
  return (
    <svg className="poster" viewBox="0 0 800 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1e7d88" /><stop offset=".5" stopColor="#f2b277" /><stop offset=".7" stopColor="#ffdca0" /></linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#3f9aa1" /><stop offset="1" stopColor="#0f4b56" /></linearGradient>
      </defs>
      <rect width="800" height="900" fill="url(#sky)" />
      <circle cx="560" cy="430" r="92" fill="#ff7a4d" /><circle cx="560" cy="430" r="68" fill="#ff5a36" />
      <path d="M0 520C90 430 150 410 210 470 270 380 340 330 420 430 500 480 560 420 640 470 700 430 760 450 800 490V700H0Z" fill="#c98a78" />
      <path d="M-20 600 130 400 200 470 300 330 470 560 540 500 640 590 820 470V720H-20Z" fill="#7d5f6b" />
      <path d="M300 330 470 560 400 720 330 520 350 440ZM130 400l70 70-30 250-50-180Z" fill="#5d4557" />
      <path d="M300 330l-45 60 22 14 18-16 20 22 24-12ZM130 400l-34 45 20 8 14-14 18 20 14-28Z" fill="#fff3dc" />
      <rect y="690" width="800" height="210" fill="url(#water)" />
      <path d="M0 690C120 640 200 660 300 700S500 740 800 680V720C600 760 300 740 0 740Z" fill="#37653c" />
      {/* viaduto */}
      <path d="M0 590H800V616H0Z" fill="#f4ddb0" /><path d="M0 610H800V620H0Z" fill="#b78a5c" />
      {arches.map((x) => (
        <g key={x}>
          <path d={`M${x} 620h100v40c-6-34-22-40-40-40s-34 6-40 40v210h-20Z`} fill="#e3bd86" />
          <path d={`M${x + 12} 650h8v220h-8ZM${x + 20} 660c6-34 22-40 40-40h-10c-18 0-26 8-30 40Z`} fill="#a97a50" />
        </g>
      ))}
      <path d="M0 860c80-14 140 8 220 0s160-10 260 2 220-12 320 0v38H0Z" fill="#0c3a44" />
      {[[90, 770], [330, 800], [600, 780], [700, 830], [210, 840]].map(([x, y]) => <path key={x} d={`M${x} ${y}q10-8 20 0t20 0 20 0`} stroke="#fff" strokeWidth="3" fill="none" opacity=".45" />)}
      {/* trem */}
      <g className="poster-train">
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${i * 132} 0)`}>
            <path d="M4 536c0-8 4-12 12-12h96c8 0 12 4 12 12v44H4Z" fill={['#f5c81e', '#3f9aa1', '#ee7fb4'][i]} />
            <path d="M4 560h120v20H4Z" fill="#000" opacity=".18" /><path d="M10 524h108v5H10Z" fill="#fff" opacity=".5" />
            {[16, 42, 68, 94].map((x) => <rect key={x} x={x} y="536" width="18" height="16" rx="2" fill="#fff6d8" />)}
            <circle cx="28" cy="582" r="9" fill="#14343a" /><circle cx="100" cy="582" r="9" fill="#14343a" /><path d="M124 568h12v5h-12Z" fill="#14343a" />
          </g>
        ))}
        <g transform="translate(396 0)">
          <path d="M4 500h50v80H4ZM50 528h96c10 0 14 8 14 22s-4 30-14 30H50Z" fill="#14343a" />
          <path d="M0 492h60v10H0Z" fill="#ff5a36" /><rect x="14" y="510" width="28" height="24" rx="3" fill="#fff6d8" />
          <path d="M124 528v-26h-6v-10h28v10h-6v26ZM78 528c0-16 20-16 20 0Z" fill="#14343a" /><path d="M72 528h5v52h-5ZM104 528h5v52h-5Z" fill="#f5c81e" />
          <path d="M158 566l22 20h-30Z" fill="#ff5a36" /><circle cx="162" cy="545" r="6" fill="#ffe9a8" />
          {[24, 62, 98, 134].map((x) => <g key={x}><circle cx={x} cy="579" r="13" fill="#ff5a36" /><circle cx={x} cy="579" r="6" fill="#14343a" /></g>)}
          {[[130, 470, 16], [104, 448, 24], [62, 430, 32], [6, 418, 38]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" opacity=".82" />)}
        </g>
      </g>
    </svg>
  );
}

interface Props {
  onStart: (players: PlayerConfig[]) => void;
  saved: GameState | null;
  onResume: () => void;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
}

export function Menu({ onStart, saved, onResume, prefs, onPrefs }: Props) {
  const initial = loadSetup();
  const [count, setCount] = useState(initial?.length ?? 3);
  const [players, setPlayers] = useState<PlayerConfig[]>(() => {
    const list = [...(initial ?? [])];
    // completa até 5 sem repetir cor
    for (const d of DEFAULT) {
      if (list.length >= 5) break;
      if (list.includes(d)) continue;
      const color = PLAYER_COLORS.find((c) => !list.some((p) => p.color === c.value))!.value;
      list.push({ ...DEFAULT[list.length], color });
    }
    return list;
  });
  const [help, setHelp] = useState(false);

  const edit = (i: number, patch: Partial<PlayerConfig>) => setPlayers((all) => all.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const pickColor = (i: number, color: string) => setPlayers((all) => {
    const other = all.findIndex((p) => p.color === color);
    return all.map((p, k) => (k === i ? { ...p, color } : k === other ? { ...p, color: all[i].color } : p));
  });
  const toggleBot = (i: number) => {
    const p = players[i];
    const automatic = BOT_NAMES.includes(p.name) || /^Jogador \d$/.test(p.name);
    const free = BOT_NAMES.find((n) => !players.some((q) => q.name === n)) ?? BOT_NAMES[i];
    edit(i, { isBot: !p.isBot, name: automatic ? (p.isBot ? `Jogador ${i + 1}` : free) : p.name });
  };
  const start = () => {
    const list = players.slice(0, count).map((p, i) => ({ ...p, name: p.name.trim() || `Jogador ${i + 1}` }));
    saveSetup(list);
    onStart(list);
  };
  const humans = players.slice(0, count).filter((p) => !p.isBot).length;

  return (
    <main className="menu">
      <div className="hero">
        <Poster />
        <div className="brand"><h1>Rotas & Destinos</h1><p>Conecte as cidades de Vastamar antes dos seus rivais.</p></div>
      </div>
      <section className="setup">
        {saved && (
          <button className="resume" onClick={onResume}>
            <b>Continuar partida</b>
            <span>{saved.players.map((p) => p.name).join(', ')}</span>
          </button>
        )}
        <h2>Nova partida</h2>
        <div className="count" role="group" aria-label="Quantidade de jogadores">
          <span>Jogadores</span>
          {[2, 3, 4, 5].map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
        </div>
        <ol className="seats">
          {players.slice(0, count).map((p, i) => (
            <li key={i}>
              <Wagon color={p.color} size={46} />
              <input id={`nome-${i}`} aria-label={`Nome do jogador ${i + 1}`} maxLength={18} value={p.name} onChange={(e) => edit(i, { name: e.target.value })} />
              <button className="kind" aria-pressed={p.isBot} onClick={() => toggleBot(i)} title="Alternar entre pessoa e bot">{p.isBot ? 'Bot' : 'Pessoa'}</button>
              <div className="swatches" role="group" aria-label={`Cor de ${p.name}`}>
                {PLAYER_COLORS.map((c) => (
                  <button key={c.value} aria-label={c.name} title={c.name} aria-pressed={p.color === c.value} style={{ background: c.value }} onClick={() => pickColor(i, c.value)} />
                ))}
              </div>
            </li>
          ))}
        </ol>
        <p className="hint">
          {humans === 0 ? 'Só bots: você assiste à partida.' : humans === 1 ? 'Você contra os bots.' : 'No mesmo aparelho: o jogo avisa a hora de passar para a próxima pessoa.'}
        </p>
        <button className="primary big" onClick={start}>Começar partida</button>
        <div className="row">
          <button onClick={() => setHelp(true)}>Como jogar</button>
          <button aria-pressed={prefs.sound} onClick={() => onPrefs({ sound: !prefs.sound })}>Som: {prefs.sound ? 'ligado' : 'desligado'}</button>
        </div>
      </section>
      {help && <Help onClose={() => setHelp(false)} />}
    </main>
  );
}
