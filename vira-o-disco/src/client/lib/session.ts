/** O navegador guarda só a credencial da vaga. Todo o estado do jogo vive no servidor. */
const key = (code: string) => `vira-o-disco:${code}`;
const memory = new Map<string, string>();

export function getToken(code: string): string | null {
  try { return localStorage.getItem(key(code)) ?? memory.get(code) ?? null; } catch { return memory.get(code) ?? null; }
}
export function setToken(code: string, token: string | null) {
  if (token) memory.set(code, token); else memory.delete(code);
  try { token ? localStorage.setItem(key(code), token) : localStorage.removeItem(key(code)); } catch { /* aba privada */ }
}

export type SpotifyMode = 'app' | 'web';
let mode: SpotifyMode = 'app';
export function spotifyMode(): SpotifyMode {
  try { return localStorage.getItem('vira-o-disco:spotify') === 'web' ? 'web' : 'app'; } catch { return mode; }
}
export function setSpotifyMode(m: SpotifyMode) {
  mode = m;
  try { localStorage.setItem('vira-o-disco:spotify', m); } catch { /* aba privada */ }
}

/** Identificador anônimo e aleatório deste aparelho, para o servidor não repetir cartas entre partidas. */
export function deviceId(): string {
  const make = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    const k = 'vira-o-disco:aparelho';
    const id = localStorage.getItem(k) ?? make();
    localStorage.setItem(k, id);
    return id;
  } catch { return make(); }
}
