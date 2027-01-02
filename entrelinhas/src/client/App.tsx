import { useCallback, useEffect, useState } from 'react';
import { apply, createMatch } from '../engine/game';
import type { Action, Match } from '../engine/types';
import { setSound } from './lib/sound';
import { store, type Settings, type Setup } from './lib/storage';
import { Home } from './screens/Home';
import { Rules } from './screens/Rules';
import { SettingsScreen } from './screens/Settings';
import { SetupScreen } from './screens/Setup';
import { Game } from './screens/Game';

type Screen = 'home' | 'setup' | 'rules' | 'settings' | 'game';
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [match, setMatch] = useState<Match | null>(store.loadMatch);
  const [settings, setSettings] = useState<Settings>(store.loadSettings);

  useEffect(() => { setSound(settings.sound); document.documentElement.classList.toggle('calm', settings.calm); store.saveSettings(settings); }, [settings]);
  useEffect(() => { store.saveMatch(match); }, [match]);
  useEffect(() => { scrollTo(0, 0); }, [screen]);

  // Ações inválidas (um toque duplo, por exemplo) são recusadas pelo motor e não mudam a partida.
  const dispatch = useCallback((a: Action) => setMatch((m) => { try { return m && apply(m, a); } catch (e) { console.warn(e instanceof Error ? e.message : e); return m; } }), []);
  const start = ({ players, config }: Setup) => { store.saveSetup({ players, config }); setMatch(createMatch(players, config, newSeed())); setScreen('game'); };
  const home = () => setScreen('home');

  if (screen === 'setup') return <SetupScreen onBack={home} onStart={start} settings={settings} />;
  if (screen === 'rules') return <Rules onBack={home} />;
  if (screen === 'settings') return <SettingsScreen value={settings} onChange={setSettings} onBack={home} hasMatch={Boolean(match)} onForget={() => setMatch(null)} />;
  if (screen === 'game' && match) return (
    <Game key={match.id} match={match} dispatch={dispatch} settings={settings} onSettings={setSettings} onExit={home}
      onAgain={() => start({ players: match.players.map(({ name, avatar, color, ai }) => ({ name, avatar, color, ai })), config: match.config })}
      onSetup={() => setScreen('setup')} />
  );
  return <Home saved={match && match.phase !== 'final' ? match : null} onNew={() => setScreen('setup')} onResume={() => setScreen('game')} onRules={() => setScreen('rules')} onSettings={() => setScreen('settings')} />;
}
