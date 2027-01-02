import { useEffect, useState } from 'react';
import { MAX_PLAYERS, MAX_ROUNDS, MIN_PLAYERS } from '../../engine/game';
import type { MatchConfig, PlayerSetup } from '../../engine/types';
import { aiStatus, type AiStatus } from '../lib/ai';
import { AVATARS, avatarSrc, COLORS, DIFFICULTIES, MODES, STYLE_CHOICES } from '../lib/look';
import { store, type Settings, type Setup } from '../lib/storage';
import { Avatar, Button, Choice, Icon, IconButton, Sheet, Stepper } from '../components/ui';
import { AiCost, AiNotice } from './Settings';

const fresh = (i: number): PlayerSetup => ({ name: '', avatar: AVATARS[i].id, color: COLORS[i].value });
const AI_NAMES = ['Íris', 'Orfeu', 'Aurora', 'Nilo', 'Zuri', 'Dante', 'Flora'].map((n) => `${n} (IA)`);
const DEFAULT: MatchConfig = { narrator: 'human', aiRounds: [], rounds: null, difficulty: 'medio', style: 'variado' };

export function SetupScreen({ onBack, onStart, settings }: { onBack: () => void; onStart: (s: Setup) => void; settings: Settings }) {
  const last = useState(store.loadSetup)[0];
  const [players, setPlayers] = useState<PlayerSetup[]>(last?.players ?? [0, 1, 2, 3].map(fresh));
  const [config, setConfig] = useState<MatchConfig>({ ...DEFAULT, ...last?.config });
  const [step, setStep] = useState<'players' | 'match'>('players');
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [ai, setAi] = useState<AiStatus | null>(null);
  useEffect(() => { void aiStatus().then(setAi); }, []);
  useEffect(() => { scrollTo(0, 0); }, [step]);

  const set = (p: Partial<MatchConfig>) => setConfig((c) => ({ ...c, ...p }));
  const resize = (n: number) => setPlayers((ps) => {
    if (n < ps.length) { const cut = ps.slice(0, n); return cut.every((p) => p.ai) ? [...cut.slice(0, -1), ps.find((p) => !p.ai)!] : cut; }
    const avatar = AVATARS.find((a) => !ps.some((p) => p.avatar === a.id))!.id, color = COLORS.find((c) => !ps.some((p) => p.color === c.value))!.value;
    return [...ps, { name: '', avatar, color }];
  });
  // Avatar e cor são únicos: ao pegar os de outra pessoa, as duas trocam.
  const change = (i: number, key: 'avatar' | 'color', v: string) => setPlayers((ps) => ps.map((p, k) => (k === i ? { ...p, [key]: v } : p[key] === v ? { ...p, [key]: ps[i][key] } : p)));
  const move = (i: number, d: number) => setPlayers((ps) => { const o = [...ps]; [o[i], o[i + d]] = [o[i + d], o[i]]; return o; });
  const people = players.filter((p) => !p.ai).length;
  const freeName = (ps: PlayerSetup[]) => AI_NAMES.find((n) => !ps.some((p) => p.name === n))!;
  const setAiPlayer = (i: number, on: boolean) => { setError(''); setPlayers((ps) => ps.map((p, k) => (k === i && Boolean(p.ai) !== on ? { ...p, ai: on, name: on ? freeName(ps) : '' } : p))); };
  // Ocupa o último lugar sem nome. Se todos já têm nome, abre um lugar novo.
  const addAi = () => {
    const empty = players.map((p) => !p.ai && !p.name.trim()).lastIndexOf(true);
    if (empty >= 0 && people > 1) setAiPlayer(empty, true);
    else { resize(players.length + 1); setPlayers((ps) => ps.map((p, k) => (k === ps.length - 1 ? { ...p, ai: true, name: freeName(ps) } : p))); }
  };
  const canAdd = people > 1 && players.some((p) => !p.ai && !p.name.trim()) || players.length < MAX_PLAYERS;
  const mix = () => setPlayers((ps) => ps.map((p) => [crypto.getRandomValues(new Uint32Array(1))[0], p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p));

  const next = () => {
    const names = players.map((p) => p.name.trim().toLocaleLowerCase('pt-BR')), empty = names.findIndex((n) => !n);
    if (empty >= 0) { setError(`Falta o nome do jogador ${empty + 1}.`); document.getElementById(`nome-${empty}`)?.focus(); return; }
    const twin = names.findIndex((n, i) => names.indexOf(n) !== i);
    if (twin >= 0) { setError('Dois jogadores estão com o mesmo nome. Mude um deles.'); document.getElementById(`nome-${twin}`)?.focus(); return; }
    setError(''); setStep('match');
  };

  const aiNarrates = config.narrator !== 'human', usesAi = aiNarrates || players.some((p) => p.ai), blocked = usesAi && !ai?.configured;
  const needsCode = usesAi && ai?.needsCode && !settings.aiCode, noRounds = config.narrator === 'custom' && !config.aiRounds.length;
  const shownRounds = config.rounds ?? 15;

  if (step === 'match') return (
    <main className="page">
      <header className="bar-top"><IconButton icon="back" label="Voltar aos jogadores" onClick={() => setStep('players')} /><h1>A partida</h1></header>
      <section><Choice name="narrador" legend="Quem narra" options={MODES} value={config.narrator} onChange={(narrator) => set({ narrator })} /></section>
      {usesAi && !ai && <p role="status">Procurando a IA…</p>}
      {usesAi && ai && !ai.configured && <AiNotice />}
      {usesAi && ai?.viaClaude && <AiCost />}
      {usesAi && ai?.configured && (
        <section>
          {!aiNarrates && <p>Quando um jogador IA narrar, a pista segue estas escolhas.</p>}
          {config.narrator === 'custom' && (
            <fieldset className="choice"><legend>Rodadas narradas pela IA</legend>
              <div>{Array.from({ length: shownRounds }, (_, i) => i + 1).map((n) => (
                <label key={n}><input type="checkbox" checked={config.aiRounds.includes(n)} onChange={(e) => set({ aiRounds: e.target.checked ? [...config.aiRounds, n].sort((a, b) => a - b) : config.aiRounds.filter((r) => r !== n) })} /><span><b>{n}</b></span></label>
              ))}</div>
            </fieldset>
          )}
          <Choice name="dificuldade" legend="Dificuldade das pistas" options={DIFFICULTIES} value={config.difficulty} onChange={(difficulty) => set({ difficulty })} />
          <Choice name="estilo" legend="Personalidade do narrador" options={STYLE_CHOICES} value={config.style} onChange={(style) => set({ style })} />
          {needsCode && <p className="warn">Informe o código de acesso da IA em Configurações, na tela inicial.</p>}
        </section>
      )}
      <section>
        <Choice name="duracao" legend="Duração" options={[{ value: 'casa', name: 'Até a casa 30' }, { value: 'rodadas', name: 'Número de rodadas' }]} value={config.rounds === null ? 'casa' : 'rodadas'} onChange={(v) => set({ rounds: v === 'casa' ? null : players.length * 2 })} />
        {config.rounds !== null && <div className="row"><p>Termina antes se alguém chegar à casa 30.</p><Stepper label="rodadas" value={config.rounds} min={1} max={MAX_ROUNDS} onChange={(rounds) => set({ rounds, aiRounds: config.aiRounds.filter((r) => r <= rounds) })} /></div>}
      </section>
      <footer className="dock">
        {blocked && ai && aiNarrates && <Button kind="soft" onClick={() => set({ narrator: 'human' })}>Usar narrador humano</Button>}
        <Button disabled={blocked || needsCode || noRounds} onClick={() => onStart({ players, config: config.narrator === 'custom' ? config : { ...config, aiRounds: [] } })}>{noRounds && !blocked ? 'Marque ao menos uma rodada' : 'Iniciar partida'}</Button>
      </footer>
    </main>
  );

  return (
    <main className="page">
      <header className="bar-top"><IconButton icon="back" label="Voltar ao início" onClick={onBack} /><h1>Jogadores</h1><Stepper label="jogadores" value={players.length} min={MIN_PLAYERS} max={MAX_PLAYERS} onChange={resize} /></header>
      <div className="row"><p>Quem está no topo da lista narra primeiro.</p><Button kind="line" onClick={mix}><Icon name="dice" /> Sortear</Button></div>
      <ol className="people">
        {players.map((p, i) => (
          <li key={p.avatar}>
            <button type="button" className="pick-avatar" aria-label={`Avatar e cor de ${p.name || `jogador ${i + 1}`}`} onClick={() => setEditing(i)}><Avatar p={p} size={54} /></button>
            <input id={`nome-${i}`} aria-label={`Nome do jogador ${i + 1}`} placeholder={`Jogador ${i + 1}`} maxLength={14} autoComplete="off" enterKeyHint="next" value={p.name}
              onChange={(e) => { const name = e.target.value; setError(''); setPlayers((ps) => ps.map((q, k) => (k === i ? { ...q, name } : q))); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { const n = document.getElementById(`nome-${i + 1}`); if (n) n.focus(); else next(); } }} />
            <span className="arrows"><IconButton icon="up" label="Subir" disabled={i === 0} onClick={() => move(i, -1)} /><IconButton icon="down" label="Descer" disabled={i === players.length - 1} onClick={() => move(i, 1)} /></span>
          </li>
        ))}
      </ol>
      <div className="add-ai"><Button kind="line" disabled={!canAdd} onClick={addAi}><Icon name="plus" /> Adicionar jogador IA</Button><small>A IA escolhe cartas, vota, narra na vez dela e disputa a partida. Para trocar entre pessoa e IA, toque no avatar.</small></div>
      {players.some((p) => p.ai) && ai && !ai.configured && <AiNotice />}
      {players.some((p) => p.ai) && ai?.viaClaude && <AiCost />}
      <footer className="dock">{error && <p className="warn" role="alert">{error}</p>}<Button onClick={next}>Continuar</Button></footer>
      {editing !== null && (
        <Sheet title={players[editing].name || `Jogador ${editing + 1}`} onClose={() => setEditing(null)}>
          {(players[editing].ai || people > 1) && <Choice name="tipo" legend="Quem joga" options={[{ value: 'pessoa', name: 'Pessoa' }, { value: 'ia', name: 'IA' }]} value={players[editing].ai ? 'ia' : 'pessoa'} onChange={(v) => setAiPlayer(editing, v === 'ia')} />}
          <h3>Avatar</h3>
          <div className="avatars">{AVATARS.map((a) => <button type="button" key={a.id} aria-label={a.name} aria-pressed={players[editing].avatar === a.id} onClick={() => change(editing, 'avatar', a.id)}><img src={avatarSrc(a.id)} alt="" /></button>)}</div>
          <h3>Cor</h3>
          <div className="colors">{COLORS.map((c) => <button type="button" key={c.value} aria-label={c.name} aria-pressed={players[editing].color === c.value} style={{ background: c.value }} onClick={() => change(editing, 'color', c.value)}>{players[editing].color === c.value && <Icon name="check" />}</button>)}</div>
          <Button onClick={() => setEditing(null)}>Pronto</Button>
        </Sheet>
      )}
    </main>
  );
}
