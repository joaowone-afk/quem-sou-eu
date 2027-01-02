import { useEffect, useState } from 'react';
import { createGame } from '../game/engine';
import type { GameState, PlayerConfig } from '../game/types';
import { Game } from './Game';
import { Menu } from './Menu';
import { setSound } from './sound';
import { loadGame, loadPrefs, saveGame, savePrefs, type Prefs } from './storage';

export function App() {
  const [session, setSession] = useState<{ id: number; game: GameState } | null>(null);
  const [saved, setSaved] = useState(loadGame);
  const [prefs, setPrefs] = useState(loadPrefs);

  useEffect(() => { setSound(prefs.sound); savePrefs(prefs); }, [prefs]);

  const open = (game: GameState) => setSession({ id: Date.now(), game });
  const start = (players: PlayerConfig[]) => open(createGame(players));
  const patch = (p: Partial<Prefs>) => setPrefs((old) => ({ ...old, ...p }));

  if (!session) {
    return <Menu onStart={start} saved={saved && saved.phase !== 'over' ? saved : null} onResume={() => saved && open(saved)} prefs={prefs} onPrefs={patch} />;
  }
  return (
    <Game key={session.id} initial={session.game} prefs={prefs} onPrefs={patch}
      onReplay={() => start(session.game.players.map(({ name, color, isBot }) => ({ name, color, isBot })))}
      onExit={() => {
        const last = loadGame();
        if (last?.phase === 'over') saveGame(null);
        setSaved(last);
        setSession(null);
      }} />
  );
}
