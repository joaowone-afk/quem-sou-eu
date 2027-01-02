import { useEffect, useRef, useState } from 'react';
import { CLUE_MAX } from '../../engine/game';
import type { Action, Match, Player } from '../../engine/types';
import { AiError, aiClue } from '../lib/ai';
import { cardSrc } from '../lib/look';
import { play } from '../lib/sound';
import { CardGrid, CardViewer } from '../components/Cards';
import { Button, Clue, Sheet } from '../components/ui';
import { clueBy } from './Game';

interface Turn { match: Match; player: Player; dispatch: (a: Action) => void }

function Confirm({ card, title, text, yes, onYes, onNo }: { card: string; title: string; text: string; yes: string; onYes: () => void; onNo: () => void }) {
  return <Sheet title={title} onClose={onNo}><div className="confirm"><img src={cardSrc(card)} alt="Carta escolhida" /><p>{text}</p></div><div className="pair"><Button kind="soft" onClick={onNo}>Trocar</Button><Button onClick={() => { play('confirm'); onYes(); }}>{yes}</Button></div></Sheet>;
}

export function Narrate({ player, dispatch }: Turn) {
  const [card, setCard] = useState<string | null>(null), [clue, setClue] = useState(''), [view, setView] = useState<number | null>(null), [ask, setAsk] = useState(false);
  const ready = card && clue.trim();
  return (
    <section className="turn split">
      <div>
        <h1>{player.name}, escolha uma carta</h1>
        <p className="hint">Toque para ver de perto. Só você está vendo.</p>
        <CardGrid cards={player.hand} selected={card} onOpen={setView} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (ready) setAsk(true); }}>
        <label htmlFor="pista">Sua pista</label>
        <textarea id="pista" rows={2} maxLength={CLUE_MAX} placeholder="Uma palavra, frase, sensação ou lembrança" value={clue} enterKeyHint="done" onChange={(e) => setClue(e.target.value.replace(/\n/g, ' '))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
        <small>{CLUE_MAX - clue.length} letras restantes</small>
        <Button disabled={!ready} onClick={() => setAsk(true)}>{!card ? 'Escolha uma carta' : !clue.trim() ? 'Escreva a pista' : 'Confirmar Pista'}</Button>
      </form>
      {view !== null && <CardViewer cards={player.hand} start={view} action={() => 'Selecionar Carta'} onPick={(c) => { setCard(c); setView(null); play('page'); }} onClose={() => setView(null)} />}
      {ask && card && <Confirm card={card} title="Confirmar pista?" text={`“${clue.trim()}”`} yes="Confirmar Pista" onNo={() => setAsk(false)} onYes={() => dispatch({ type: 'clue', playerId: player.id, card, clue })} />}
    </section>
  );
}

export function Choose({ match, player, dispatch }: Turn) {
  const [view, setView] = useState<number | null>(null), [card, setCard] = useState<string | null>(null);
  return (
    <section className="turn">
      <Clue text={match.round.clue!} by={clueBy(match)} />
      <p className="hint">{player.name}, qual das suas cartas combina com a pista?</p>
      <CardGrid cards={player.hand} selected={card} onOpen={setView} />
      {view !== null && <CardViewer cards={player.hand} start={view} action={() => 'Selecionar Carta'} onPick={(c) => { setView(null); setCard(c); }} onClose={() => setView(null)} />}
      {card && <Confirm card={card} title="Enviar esta carta?" text="Depois de enviar, não dá para trocar." yes="Enviar carta" onNo={() => setCard(null)} onYes={() => dispatch({ type: 'pick', playerId: player.id, card })} />}
    </section>
  );
}

export function Vote({ match, player, dispatch }: Turn) {
  const { table, picks, clue } = match.round, own = picks[player.id];
  const [view, setView] = useState<number | null>(null), [card, setCard] = useState<string | null>(null);
  return (
    <section className="turn">
      <Clue text={clue!} by={clueBy(match)} />
      <p className="hint">{player.name}, qual destas cartas inspirou a pista?</p>
      <CardGrid cards={table} numbered own={own} selected={card} onOpen={setView} />
      {view !== null && <CardViewer cards={table} start={view} numbered own={own} action={(i) => `Votar na Carta ${i + 1}`} onPick={(c) => { setView(null); setCard(c); }} onClose={() => setView(null)} />}
      {card && <Confirm card={card} title={`Votar na Carta ${table.indexOf(card) + 1}?`} text="Cada pessoa tem um voto, e ele não pode ser trocado." yes="Confirmar voto" onNo={() => setCard(null)} onYes={() => dispatch({ type: 'vote', playerId: player.id, card })} />}
    </section>
  );
}

export function AiTurn({ match, dispatch, code }: { match: Match; dispatch: (a: Action) => void; code: string }) {
  const [error, setError] = useState<AiError | null>(null), [tries, setTries] = useState(0);
  const latest = useRef(match); latest.current = match;
  useEffect(() => {
    const stop = new AbortController();
    setError(null);
    aiClue(latest.current, code, stop.signal).then(
      (r) => { if (!stop.signal.aborted) { play('confirm'); dispatch({ type: 'aiClue', ...r }); } },
      (e) => { if (!stop.signal.aborted) setError(e instanceof AiError ? e : new AiError('ai_error', 'Algo deu errado ao criar a pista.')); });
    return () => stop.abort();
  }, [tries, code]);
  const next = match.players[match.nextNarrator];
  return (
    <section className="oracle" aria-live="polite">
      <div className={error ? 'fan still' : 'fan'}>{[0, 1, 2, 3, 4, 5].map((i) => <img key={i} src="./art/back.webp" alt="" />)}</div>
      {error ? <>
        <h1>{error.code === 'not_configured' ? 'O Narrador IA precisa ser configurado' : 'A pista não veio'}</h1>
        <p>{error.message}</p>
        {error.code !== 'not_granted' && <Button onClick={() => setTries((t) => t + 1)}>Tentar de novo</Button>}
        <Button kind="soft" onClick={() => dispatch({ type: 'aiToHuman' })}>{next.name} narra esta rodada</Button>
      </> : <>
        <h1>O Narrador IA está olhando as cartas</h1>
        <p>Ele escolhe uma ilustração em segredo e procura as palavras certas. Pode levar até um minuto.</p>
      </>}
    </section>
  );
}
