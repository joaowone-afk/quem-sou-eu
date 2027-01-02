import type { GameState, PlayerConfig } from '../game/types';

// O armazenamento pode não existir (modo privado, página embutida): o jogo segue sem ele.
function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* sem armazenamento */ }
}

const GAME = 'rotas-destinos:partida:v1';
const SETUP = 'rotas-destinos:jogadores:v1';
const PREFS = 'rotas-destinos:preferencias:v1';

export interface Prefs { sound: boolean; fast: boolean }

export const loadGame = () => read<GameState>(GAME);
export const saveGame = (g: GameState | null) => write(GAME, g);
export const loadSetup = () => read<PlayerConfig[]>(SETUP);
export const saveSetup = (p: PlayerConfig[]) => write(SETUP, p);
export const loadPrefs = (): Prefs => ({ sound: true, fast: false, ...read<Partial<Prefs>>(PREFS) });
export const savePrefs = (p: Prefs) => write(PREFS, p);
