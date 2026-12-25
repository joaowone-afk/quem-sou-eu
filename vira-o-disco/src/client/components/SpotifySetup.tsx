import { useState } from 'react';
import { setSpotifyMode, spotifyMode } from '../lib/session';

export function SpotifySetup() {
  const [mode, set] = useState(spotifyMode());
  return (
    <fieldset className="rounded-3xl border border-groove bg-deck p-4 text-left">
      <legend className="px-2 font-semibold">Como este celular abre o Spotify?</legend>
      <div className="grid grid-cols-2 gap-3">
        {([['app', 'Aplicativo'], ['web', 'Navegador']] as const).map(([v, label]) => (
          <label key={v} className={`grid min-h-12 cursor-pointer place-items-center rounded-2xl border-2 font-semibold ${mode === v ? 'border-violet bg-violet' : 'border-groove'}`}>
            <input type="radio" name="sp" className="sr-only" checked={mode === v} onChange={() => { set(v); setSpotifyMode(v); }} />{label}
          </label>
        ))}
      </div>
      <p className="mt-3 text-sm text-haze">Deixe o Spotify aberto e com login feito. Sem Premium, ele pode tocar em ordem aleatória ou só uma prévia.</p>
    </fieldset>
  );
}
