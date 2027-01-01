import { useEffect, useState } from 'react';
import { Button, Card, Logo } from '../components/ui';
import { SoundButton } from '../components/TopBar';
import { useGame } from '../lib/game';
import { LIMITS } from '../../../shared/protocol';

export function Home() {
  const { create, join, busy } = useGame();
  const urlCode = new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? '';
  const [name, setName] = useState(() => localStorage.getItem('qse:name') ?? '');
  const [code, setCode] = useState(urlCode);
  const [mode, setMode] = useState<'menu' | 'join'>(urlCode ? 'join' : 'menu');
  const [err, setErr] = useState('');

  useEffect(() => {
    localStorage.setItem('qse:name', name);
  }, [name]);

  const validName = () => {
    if (!name.trim()) {
      setErr('Digite seu nome para jogar.');
      document.getElementById('player-name')?.focus();
      return false;
    }
    setErr('');
    return true;
  };

  const onCreate = async () => {
    if (validName()) await create(name.trim());
  };
  const onJoin = async () => {
    if (!validName()) return;
    if (code.trim().length < 4) {
      setErr('Digite o código da sala.');
      return;
    }
    await join(code.trim(), name.trim());
  };

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-md flex-col">
      <div className="flex justify-end">
        <SoundButton />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-6 py-6">
        <div className="anim-pop">
          <div className="mb-3 text-center text-6xl">🎭</div>
          <Logo />
          <p className="mt-3 text-center text-white/70">
            O jogo de festa em que todo mundo sabe quem você é… <b className="text-yellow">menos você!</b>
          </p>
        </div>

        <Card className="anim-rise space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-bold text-white/70">SEU NOME</span>
            <input
              id="player-name"
              value={name}
              maxLength={LIMITS.nameMax}
              onChange={(e) => setName(e.target.value)}
              placeholder="Como te chamam?"
              autoComplete="nickname"
              enterKeyHint="go"
              className="w-full rounded-2xl bg-white px-4 py-3 text-xl font-bold text-ink outline-none ring-4 ring-transparent focus:ring-violet"
              onKeyDown={(e) => e.key === 'Enter' && (mode === 'join' ? onJoin() : onCreate())}
            />
          </label>

          {mode === 'menu' ? (
            <div className="grid gap-3">
              <Button size="lg" variant="pink" onClick={onCreate} loading={busy.create}>
                🎉 Criar partida
              </Button>
              <Button size="lg" variant="cyan" onClick={() => setMode('join')}>
                🚪 Entrar em uma partida
              </Button>
            </div>
          ) : (
            <div className="grid gap-3">
              {urlCode && (
                <div className="rounded-2xl bg-violet/25 px-4 py-2 text-center text-sm">
                  Você foi convidado para a sala <b className="font-display text-yellow tracking-widest">{urlCode}</b>
                </div>
              )}
              <label className="block">
                <span className="mb-1 block text-sm font-bold text-white/70">CÓDIGO DA SALA</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
                  placeholder="ABCDE"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="text"
                  className="w-full rounded-2xl bg-white px-4 py-3 text-center font-display text-3xl tracking-[0.4em] text-ink outline-none ring-4 ring-transparent focus:ring-cyan"
                  onKeyDown={(e) => e.key === 'Enter' && onJoin()}
                />
              </label>
              <Button size="lg" variant="cyan" onClick={onJoin} loading={busy.join}>
                Entrar na sala
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMode('menu')}>
                ← Voltar
              </Button>
            </div>
          )}
          {err && <p className="text-center font-bold text-coral">{err}</p>}
        </Card>

        <details className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/80">
          <summary className="cursor-pointer font-bold">Como jogar?</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Uma pessoa cria a sala e compartilha o link ou QR Code.</li>
            <li>Cada um recebe um personagem secreto. Todos colocam o celular na testa por 10 segundos e leem o personagem dos outros. 🔔 Ao ouvir o sininho, pode olhar o celular.</li>
            <li>Se o grupo achar que você não conhece quem está na sua testa, toque em TROCAR MEU PERSONAGEM e mostre o novo na testa.</li>
            <li>Na sua vez, faça UMA pergunta de SIM ou NÃO em voz alta, os amigos respondem e você marca a resposta. A vez passa para o próximo.</li>
            <li>Na sua 1ª vez, toque em REVELAR com o celular na testa para os amigos relembrarem seu personagem. Da 2ª rodada em diante a vez já começa na pergunta — use CONFERIR se alguém esqueceu. Toque em ACERTEI! quando descobrir quem é.</li>
          </ol>
        </details>
      </div>
    </div>
  );
}
