import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { narratorId, playerById } from '../../engine/game';
import type { Action, Match } from '../../engine/types';
import { aiChoice } from '../lib/ai';
import { cardSrc } from '../lib/look';
import type { Settings } from '../lib/storage';
import { play } from '../lib/sound';
import { Board, Scores } from '../components/Board';
import { CardGrid, CardViewer } from '../components/Cards';
import { Avatar, Button, Clue, IconButton, Sheet } from '../components/ui';
import { RulesText } from './Rules';
import { Toggle } from './Settings';
import { AiMove, AiTurn, Choose, Narrate, Vote } from './Turns';
import { Final, Result } from './Result';

interface Props { match: Match; dispatch: (a: Action) => void; settings: Settings; onSettings: (s: Settings) => void; onExit: () => void; onAgain: () => void; onSetup: () => void }

export const clueBy = (m: Match) => { const id = narratorId(m.round); return id ? `Pista de ${playerById(m, id).name}` : 'Pista do Narrador IA'; };

export function Game({ match: m, dispatch, settings, onSettings, onExit, onAgain, onSetup }: Props) {
  const [panel, setPanel] = useState<'menu' | 'board' | 'rules' | null>(null);
  // Cada vez de jogar começa atrás da tela de privacidade, inclusive ao retomar uma partida salva.
  const [openFor, setOpenFor] = useState('');
  const turn = m.phase === 'narrate' ? narratorId(m.round)! : m.phase === 'choose' || m.phase === 'vote' ? m.round.queue[0] : null;
  const key = `${m.round.number}-${m.phase}-${turn ?? ''}`;
  useEffect(() => { scrollTo(0, 0); }, [key, openFor]);
  useEffect(() => { if (m.phase === 'narrate' || m.phase === 'ai') m.players.forEach((p) => p.hand.forEach((c) => { new Image().src = cardSrc(c); })); }, [m.round.number]);

  // Os jogadores IA pensam em segundo plano, todos ao mesmo tempo, enquanto as pessoas jogam.
  const thinking = useRef(new Map<string, Promise<string>>()), stop = useRef(new AbortController());
  useEffect(() => { if (stop.current.signal.aborted) stop.current = new AbortController(); return () => stop.current.abort(); }, []);
  const think = (id: string, again = false) => {
    const k = `${m.round.number}-${m.phase}-${id}`;
    if (again || !thinking.current.has(k)) {
      const r = m.round, voting = m.phase === 'vote';
      const job = aiChoice({ task: voting ? 'vote' : 'pick', clue: r.clue!, cards: voting ? r.table.filter((c) => c !== r.picks[id]) : playerById(m, id).hand }, settings.aiCode, stop.current.signal);
      job.catch(() => {}); // o erro aparece quando chegar a vez deste jogador
      thinking.current.set(k, job);
    }
    return thinking.current.get(k)!;
  };
  useEffect(() => { if (m.phase === 'choose' || m.phase === 'vote') m.round.queue.forEach((id) => { if (playerById(m, id).ai) void think(id); }); }, [m.round.number, m.phase]);

  if (m.phase === 'final') return <Final match={m} onAgain={onAgain} onSetup={onSetup} onExit={onExit} calm={settings.calm} />;

  const player = turn ? playerById(m, turn) : null;
  const alone = m.players.filter((p) => !p.ai).length === 1; // uma pessoa só não precisa passar o aparelho
  const locked = player !== null && !player.ai && !alone && openFor !== key;
  return (
    <div className="game">
      <header className="top">
        <IconButton icon="menu" label="Menu" onClick={() => setPanel('menu')} />
        <span>Rodada {m.round.number}{m.config.rounds ? ` de ${m.config.rounds}` : ''}</span>
        <IconButton icon="board" label="Ver tabuleiro" disabled={m.phase === 'result'} onClick={() => setPanel('board')} />
      </header>
      <main key={locked ? `lock-${key}` : key} className="stage">
        {locked && player ? (
          <section className="pass" style={{ '--c': player.color } as CSSProperties}>
            <img className="pass-back" src="./art/back.webp" alt="" />
            <Avatar p={player} size={112} />
            <h1>Passe o aparelho para {player.name}</h1>
            <p>{m.phase === 'narrate' ? 'É a sua vez de narrar.' : m.phase === 'choose' ? 'É hora de escolher uma carta.' : 'É hora de votar.'} Só {player.name} deve olhar a tela agora.</p>
            <Button onClick={() => { play('page'); setOpenFor(key); }}>Sou {player.name}</Button>
          </section>
        ) : player?.ai && m.phase !== 'narrate' ? <AiMove match={m} player={player} dispatch={dispatch} think={think} />
          : player?.ai ? <AiTurn match={m} player={player} dispatch={dispatch} code={settings.aiCode} />
          : m.phase === 'narrate' ? <Narrate match={m} player={player!} dispatch={dispatch} />
          : m.phase === 'ai' ? <AiTurn match={m} dispatch={dispatch} code={settings.aiCode} />
          : m.phase === 'choose' ? <Choose match={m} player={player!} dispatch={dispatch} />
          : m.phase === 'reveal' ? <Table match={m} onVote={() => { play('confirm'); dispatch({ type: 'openVoting' }); }} />
          : m.phase === 'vote' ? <Vote match={m} player={player!} dispatch={dispatch} />
          : <Result match={m} onNext={() => dispatch({ type: 'next' })} calm={settings.calm} />}
      </main>
      {panel === 'menu' && (
        <Sheet title="Menu" onClose={() => setPanel(null)}>
          <Toggle id="som-jogo" label="Efeitos sonoros" on={settings.sound} onChange={(sound) => onSettings({ ...settings, sound })} />
          <Button kind="soft" onClick={() => setPanel('rules')}>Ver regras</Button>
          <Button kind="soft" onClick={onExit}>Sair para o início</Button>
          <p>A partida fica salva neste aparelho.</p>
        </Sheet>
      )}
      {panel === 'rules' && <Sheet title="Regras" onClose={() => setPanel(null)}><RulesText /></Sheet>}
      {panel === 'board' && <Sheet title="Tabuleiro" onClose={() => setPanel(null)}><Board players={m.players} calm /><Scores players={m.players} /></Sheet>}
    </div>
  );
}

function Table({ match: m, onVote }: { match: Match; onVote: () => void }) {
  const [view, setView] = useState<number | null>(null);
  useEffect(() => play('deal'), []);
  const nid = narratorId(m.round);
  return (
    <section className="turn">
      <Clue text={m.round.clue!} by={clueBy(m)} />
      <p className="hint">Uma destas cartas inspirou a pista. Conversem, mas ninguém conta qual é a sua.</p>
      <CardGrid cards={m.round.table} numbered onOpen={setView} />
      <footer className="dock"><Button onClick={onVote}>Começar votação</Button>{nid && <p>{playerById(m, nid).name} não vota nesta rodada.</p>}</footer>
      {view !== null && <CardViewer cards={m.round.table} start={view} numbered onClose={() => setView(null)} />}
    </section>
  );
}
