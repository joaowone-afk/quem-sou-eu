import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { isOver, narratorId, ownerOf, playerById, TRACK } from '../../engine/game';
import { awards, ranking } from '../../engine/stats';
import type { Match, Player } from '../../engine/types';
import { cardSrc, STYLE_NAMES } from '../lib/look';
import { play } from '../lib/sound';
import { Board, Scores } from '../components/Board';
import { CardViewer } from '../components/Cards';
import { Avatar, Button, Clue, Icon } from '../components/ui';
import { clueBy } from './Game';

const list = (names: string[]) => new Intl.ListFormat('pt-BR').format(names);

function why(m: Match, p: Player): string {
  const r = m.round, g = r.result!.gains[p.id], hit = r.votes[p.id] === r.narratorCard, out = r.result!.outcome;
  if (p.id === narratorId(r)) return out === 'some' ? 'Narrou na medida: 3' : out === 'all' ? 'Narrou, e todos acertaram: 0' : 'Narrou, e ninguém acertou: 0';
  const base = out === 'some' ? (hit ? 'Acertou: 3' : 'Errou: 0') : out === 'all' ? 'Todos acertaram: 2' : 'Ninguém acertou: 2';
  return g.bonus ? `${base}, mais ${g.bonus} ${g.bonus === 1 ? 'voto recebido' : 'votos recebidos'}` : base;
}

export function Result({ match: m, onNext, calm }: { match: Match; onNext: () => void; calm: boolean }) {
  const [stage, setStage] = useState<'wait' | 'cards' | 'points'>('wait'), [view, setView] = useState<number | null>(null);
  useEffect(() => { scrollTo(0, 0); }, [stage]);
  const r = m.round, { outcome, correct, gains } = r.result!, names = correct.map((id) => playerById(m, id).name);
  const from = useMemo(() => Object.fromEntries(m.players.map((p) => [p.id, p.score - gains[p.id].total])), [m]);

  if (stage === 'wait') return (
    <section className="oracle">
      <div className="fan still">{r.table.slice(0, 6).map((c) => <img key={c} src="./art/back.webp" alt="" />)}</div>
      <h1>Todos votaram</h1>
      <p>Ponham o aparelho no meio da mesa. A revelação é para todo mundo ver junto.</p>
      <Button onClick={() => { play('reveal'); setStage('cards'); }}>Revelar</Button>
    </section>
  );

  if (stage === 'cards') {
    const others = r.table.filter((c) => c !== r.narratorCard);
    const Votes = ({ card }: { card: string }) => { const v = Object.keys(r.votes).filter((id) => r.votes[id] === card).map((id) => playerById(m, id)); return v.length ? <span className="votes"><small>Votos</small>{v.map((p) => <span key={p.id}><Avatar p={p} size={28} />{p.name}</span>)}</span> : <span className="votes none">Nenhum voto</span>; };
    const owner = ownerOf(r, r.narratorCard!);
    return (
      <section className="turn result">
        <Clue text={r.clue!} by={clueBy(m)} />
        <div className="original">
          <button type="button" className="flip" aria-label="Ampliar a carta original" onClick={() => setView(r.table.indexOf(r.narratorCard!))}><img src="./art/back.webp" alt="" /><img src={cardSrc(r.narratorCard!)} alt="Carta original" /></button>
          <div>
            <h1>Era a Carta {r.table.indexOf(r.narratorCard!) + 1}</h1>
            <p className="who">{owner === 'ai' ? 'Escolhida pelo Narrador IA' : <><Avatar p={playerById(m, owner)} size={28} /> De {playerById(m, owner).name}</>}</p>
            <p>{outcome === 'all' ? 'Todos acertaram: a pista entregou demais.' : outcome === 'none' ? 'Ninguém acertou: a pista foi longe demais.' : `${list(names)} ${names.length > 1 ? 'leram' : 'leu'} nas entrelinhas.`}</p>
            <Votes card={r.narratorCard!} />
          </div>
        </div>
        {r.ai && <blockquote className="reading"><b>O que a IA viu</b> {r.ai.reading} <small>Estilo {STYLE_NAMES[r.ai.style].toLowerCase()}</small></blockquote>}
        <ul className="reveals">{others.map((c) => { const o = playerById(m, ownerOf(r, c)); return <li key={c}><button type="button" className="card" aria-label={`Ampliar carta ${r.table.indexOf(c) + 1}`} onClick={() => setView(r.table.indexOf(c))}><img src={cardSrc(c)} alt="" /><b className="num">{r.table.indexOf(c) + 1}</b></button><div><p className="who"><Avatar p={o} size={28} /> De {o.name}</p><Votes card={c} /></div></li>; })}</ul>
        <footer className="dock"><Button onClick={() => setStage('points')}>Ver os pontos</Button></footer>
        {view !== null && <CardViewer cards={r.table} start={view} numbered onClose={() => setView(null)} />}
      </section>
    );
  }

  const over = isOver(m), reached = m.players.filter((p) => p.score >= TRACK);
  return (
    <section className="turn split points-stage">
      <Board players={m.players} from={from} calm={calm} />
      <div>
        <h1>{over ? (reached.length ? `${list(reached.map((p) => p.name))} ${reached.length > 1 ? 'chegaram' : 'chegou'} à casa 30` : 'Fim da última rodada') : 'Pontos da rodada'}</h1>
        <ul className="why">{m.players.map((p) => <li key={p.id}><Avatar p={p} size={34} /><div><b>{p.name}</b><small>{why(m, p)}</small></div><span className={gains[p.id].total ? 'gain' : 'gain zero'}>+{gains[p.id].total}</span><strong aria-label={`Total ${p.score}`}>{p.score}</strong></li>)}</ul>
        <footer className="dock"><Button onClick={() => { play('page'); onNext(); }}>{over ? 'Ver o resultado final' : 'Próxima rodada'}</Button></footer>
      </div>
    </section>
  );
}

export function Final({ match: m, onAgain, onSetup, onExit, calm }: { match: Match; onAgain: () => void; onSetup: () => void; onExit: () => void; calm: boolean }) {
  const rank = ranking(m), winners = rank.filter((x) => x.place === 1).map((x) => x.player), prizes = useMemo(() => awards(m), [m]);
  const votes = m.history.reduce((n, r) => n + Object.keys(r.votes).length, 0), hits = m.history.reduce((n, r) => n + r.result!.correct.length, 0);
  useEffect(() => { play('win'); scrollTo(0, 0); }, []);
  return (
    <main className="final">
      {!calm && <div className="confetti" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ['#e8443a', '#f2b134', '#fbeedd', '#58b7b0'][i % 4], animationDelay: `${(i % 13) * 0.22}s`, animationDuration: `${3.4 + (i % 5) * 0.5}s` }} />)}</div>}
      <section className="winner">
        <div className="winner-pics">{winners.map((p) => <span key={p.id} style={{ '--c': p.color } as CSSProperties}><Icon name="crown" size={44} /><Avatar p={p} size={winners.length > 2 ? 84 : 128} /></span>)}</div>
        <h1>{winners.length > 1 ? `${list(winners.map((p) => p.name))} dividem a vitória` : `${winners[0].name} venceu`}</h1>
        <p>{winners[0].score} pontos em {m.history.length} {m.history.length === 1 ? 'rodada' : 'rodadas'}</p>
      </section>
      <section className="paper">
        <h2>Classificação</h2>
        <ol className="rank">{rank.map(({ player: p, place }) => <li key={p.id}><b>{place}º</b><Avatar p={p} size={40} /><span>{p.name}</span><strong>{p.score}</strong></li>)}</ol>
        {prizes.length > 0 && <><h2>Quem foi quem</h2><ul className="prizes">{prizes.map((a) => { const w = a.winners.map((id) => playerById(m, id)); return <li key={a.key}><span className="stack">{w.slice(0, 4).map((p) => <Avatar key={p.id} p={p} size={46} />)}</span><div><small>{a.title}</small><b>{list(w.map((p) => p.name))}</b><p>{a.detail[0].toUpperCase() + a.detail.slice(1)}.</p></div></li>; })}</ul></>}
        <p className="totals">Na partida toda, {hits} de {votes} votos encontraram a carta original.</p>
      </section>
      <section className="paper"><h2>O caminho percorrido</h2><Board players={m.players} calm /><Scores players={m.players} /></section>
      <footer className="dock"><Button onClick={onAgain}>Jogar Novamente</Button><div className="pair"><Button kind="soft" onClick={onSetup}>Mudar jogadores</Button><Button kind="soft" onClick={onExit}>Início</Button></div></footer>
    </main>
  );
}
