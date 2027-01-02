import { useEffect, useState } from 'react';
import { aiStatus, type AiStatus } from '../lib/ai';
import type { Settings } from '../lib/storage';
import { Button, IconButton } from '../components/ui';

export const Toggle = ({ id, label, hint, on, onChange }: { id: string; label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) => (
  <label className="toggle" htmlFor={id}><span><b>{label}</b>{hint && <small>{hint}</small>}</span><input id={id} type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
);

export const AiNotice = () => (
  <div className="notice" role="status">
    <b>A IA precisa ser configurada</b>
    <p>Aqui o jogo não encontrou uma IA para usar. Abra-o dentro do Claude ou, no site próprio, cadastre uma chave de API no servidor (o README explica como). Enquanto isso, joguem só entre pessoas.</p>
  </div>
);

export const AiCost = () => <p>As jogadas da IA são feitas pelo Claude e usam o limite da conta aberta neste aparelho. Na primeira vez, ele pede permissão.</p>;

export function SettingsScreen({ value, onChange, onBack, hasMatch, onForget }: { value: Settings; onChange: (s: Settings) => void; onBack: () => void; hasMatch: boolean; onForget: () => void }) {
  const [ai, setAi] = useState<AiStatus | null>(null);
  useEffect(() => { void aiStatus().then(setAi); }, []);
  const set = (p: Partial<Settings>) => onChange({ ...value, ...p });
  return (
    <main className="page">
      <header className="bar-top"><IconButton icon="back" label="Voltar" onClick={onBack} /><h1>Configurações</h1></header>
      <section>
        <Toggle id="som" label="Efeitos sonoros" on={value.sound} onChange={(sound) => set({ sound })} />
        <Toggle id="calmo" label="Reduzir animações" hint="As peças e as cartas mudam de lugar sem movimento." on={value.calm} onChange={(calm) => set({ calm })} />
      </section>
      <section>
        <h2>Inteligência artificial</h2>
        {ai === null ? <p>Procurando a IA…</p> : ai.configured ? <><p className="ok">Pronta para narrar e jogar.</p>{ai.viaClaude && <AiCost />}</> : <AiNotice />}
        {ai?.needsCode && <label className="field" htmlFor="codigo">Código de acesso da IA<input id="codigo" type="password" autoComplete="off" value={value.aiCode} onChange={(e) => set({ aiCode: e.target.value })} /></label>}
      </section>
      {hasMatch && <section><h2>Partida salva</h2><p>Há uma partida guardada neste aparelho.</p><Button kind="line" onClick={onForget}>Apagar partida salva</Button></section>}
    </main>
  );
}
