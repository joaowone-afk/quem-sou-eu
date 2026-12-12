import { Button, Card, formatMs } from '../components/ui';
import { TopBar } from '../components/TopBar';
import { useGame, useRoom } from '../lib/game';
import { Confetti } from '../components/Confetti';

const MEDALS = ['🥇', '🥈', '🥉'];

export function Finished() {
  const { state, isHost } = useRoom();
  const { act, busy, leave, showToast } = useGame();
  const results = state.results ?? [];

  const shareText = () =>
    [
      '🎭 QUEM SOU EU? — resultado',
      ...results.map((r) => `${MEDALS[r.position - 1] ?? `${r.position}º`} ${r.name} era ${r.character.name} (${formatMs(r.turnMs)})`),
    ].join('\n');

  const share = async () => {
    const text = shareText();
    try {
      if (navigator.share) {
        await navigator.share({ title: 'QUEM SOU EU? — resultado', text });
        return;
      }
    } catch {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Resultado copiado! ✅');
    } catch {
      showToast('Não foi possível compartilhar.');
    }
  };

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-2xl flex-col gap-4">
      <Confetti />
      <TopBar />
      <div className="text-center anim-pop">
        <div className="text-6xl">🏆</div>
        <h1 className="font-display text-6xl leading-none shine-text">FIM DE JOGO!</h1>
      </div>

      <Card className="space-y-2" >
        <div className="grid grid-cols-[auto_1fr_auto] gap-x-3 px-2 text-xs font-bold text-white/50">
          <span>POS.</span>
          <span>JOGADOR • PERSONAGEM</span>
          <span className="text-right">TEMPO TOTAL</span>
        </div>
        <ol className="space-y-2" data-testid="ranking">
          {results.map((r, i) => (
            <li
              key={r.playerId}
              className={`anim-rise grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-2xl p-3 ${i === 0 ? 'bg-yellow text-ink' : i === 1 ? 'bg-white/20' : i === 2 ? 'bg-coral/40' : 'bg-white/5'} ${r.playerId === state.youId ? 'ring-2 ring-cyan' : ''}`}
              style={{ animationDelay: `${i * 90}ms` }}
            >
              <span className="w-10 text-center font-display text-3xl">{MEDALS[i] ?? `${r.position}º`}</span>
              <span className="min-w-0">
                <span className="block truncate font-display text-2xl leading-tight">{r.name}</span>
                <span className="block truncate text-sm font-bold opacity-80">era {r.character.name}</span>
                <span className="block text-xs opacity-60">
                  {r.position}º a acertar • {r.questions} {r.questions === 1 ? 'pergunta' : 'perguntas'} • conferiu {r.checks}x
                </span>
              </span>
              <span className="text-right font-display text-xl tabular-nums">{formatMs(r.turnMs)}</span>
            </li>
          ))}
        </ol>
        {results.length === 0 && <p className="text-center text-white/60">Ninguém concluiu a partida.</p>}
      </Card>

      <div className="mt-auto grid gap-3 pb-2">
        {isHost ? (
          <Button size="lg" variant="lime" loading={busy['host:playAgain']} onClick={() => act('host:playAgain')}>
            🔁 JOGAR NOVAMENTE
          </Button>
        ) : (
          <div className="rounded-2xl bg-white/5 py-3 text-center font-bold text-white/70">Aguardando o HOST para jogar novamente…</div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Button size="md" variant="violet" onClick={share}>
            📤 COMPARTILHAR RESULTADO
          </Button>
          <Button size="md" variant="ghost" onClick={() => void leave()}>
            🏠 VOLTAR AO MENU
          </Button>
        </div>
      </div>
    </div>
  );
}
