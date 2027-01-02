import { useEffect, useState } from 'react';
import { createGame } from './engine/engine.js';
import { loadGame, saveGame, loadSettings, saveSettings } from './storage.js';
import { setVolume, unlockAudio } from './audio/sound.js';
import { Menu } from './ui/Menu.jsx';
import { Setup } from './ui/Setup.jsx';
import { Game } from './ui/Game.jsx';
import { RulesDialog, SettingsDialog, TutorialDialog } from './ui/dialogs/info.jsx';

export default function App() {
  const [screen, setScreen] = useState('menu');
  const [game, setGame] = useState(null); // { id, state }
  const [settings, setSettings] = useState(loadSettings);
  const [modal, setModal] = useState(null);

  useEffect(() => { setVolume(settings.volume); saveSettings(settings); }, [settings]);
  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => { window.removeEventListener('pointerdown', unlockAudio); window.removeEventListener('keydown', unlockAudio); };
  }, []);

  const play = (state) => { setGame((g) => ({ id: (g?.id || 0) + 1, state })); setScreen('game'); };
  const start = (config) => { const state = createGame(config); saveGame(state); play(state); };
  const restart = () => start({
    players: game.state.players.map(({ name, character, pawn, color, ai }) => ({ name, character, pawn, color, ai })), ...game.state.config,
  });
  const close = () => setModal(null);

  return (
    <>
      {screen === 'menu' && <Menu settings={settings} saved={loadGame()} onNew={() => setScreen('setup')} onContinue={() => { const s = loadGame(); if (s) play(s); }} open={setModal} />}
      {screen === 'setup' && <Setup onBack={() => setScreen('menu')} onStart={start} />}
      {screen === 'game' && <Game key={game.id} initial={game.state} settings={settings} setSettings={setSettings} onRestart={restart} onQuit={() => setScreen('menu')} />}
      {modal === 'rules' && <RulesDialog onClose={close} />}
      {modal === 'tutorial' && <TutorialDialog onClose={close} />}
      {modal === 'settings' && <SettingsDialog settings={settings} onChange={setSettings} onClose={close} onRules={() => setModal('rules')} onTutorial={() => setModal('tutorial')} />}
    </>
  );
}
