import type { Match, MatchConfig, PlayerSetup } from '../../engine/types';

export interface Settings { sound: boolean; calm: boolean; aiCode: string }
export interface Setup { players: PlayerSetup[]; config: MatchConfig }

// Codificado só para que as cartas secretas não fiquem legíveis de relance. Não é criptografia.
const write = (key: string, value: unknown) => { try { localStorage.setItem(`entrelinhas:${key}`, btoa(encodeURIComponent(JSON.stringify(value)))); } catch { /* armazenamento indisponível */ } };
const read = <T>(key: string): T | null => { try { const v = localStorage.getItem(`entrelinhas:${key}`); return v ? JSON.parse(decodeURIComponent(atob(v))) : null; } catch { return null; } };

export const store = {
  loadMatch: () => { const m = read<Match>('match'); return m?.version === 1 && m.phase !== 'final' ? m : null; },
  saveMatch: (m: Match | null) => write('match', m),
  loadSettings: (): Settings => ({ sound: true, calm: false, aiCode: '', ...read<Partial<Settings>>('settings') }),
  saveSettings: (s: Settings) => write('settings', s),
  loadSetup: () => read<Setup>('setup'),
  saveSetup: (s: Setup) => write('setup', s),
};
