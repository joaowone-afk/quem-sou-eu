// Persistência local. Tudo é opcional: sem localStorage o jogo continua funcionando.
const GAME = 'imperio:partida:v1';
const SETTINGS = 'imperio:config:v1';
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

export const DEFAULT_SETTINGS = { volume: 0.6, speed: 1, follow: true, view: '3d', quality: 'alta', tutorialSeen: false };
export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...read(SETTINGS) });
export const saveSettings = (s) => write(SETTINGS, s);

export function loadGame() {
  const s = read(GAME);
  return s?.version === 1 && Array.isArray(s.players) && s.phase !== 'over' ? s : null;
}
export const saveGame = (s) => write(GAME, s);
export const clearGame = () => { try { localStorage.removeItem(GAME); } catch { /* ignora */ } };
