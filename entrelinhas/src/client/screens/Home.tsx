import type { Match } from '../../engine/types';
import { Button, Thread } from '../components/ui';

export const Home = ({ saved, onNew, onResume, onRules, onSettings }: { saved: Match | null; onNew: () => void; onResume: () => void; onRules: () => void; onSettings: () => void }) => (
  <main className="home">
    <img className="hero" src="./art/cover.webp" alt="Um livro aberto de onde saem uma baleia voadora, um castelo, um balão e uma árvore vermelha" />
    <div className="title">
      <Thread /><h1>Entrelinhas</h1><Thread flip />
      <p>Um jogo de imagens, pistas e interpretações</p>
    </div>
    <nav>
      {saved && <Button onClick={onResume}>Continuar partida<small>Rodada {saved.round.number}, {saved.players.length} jogadores</small></Button>}
      <Button kind={saved ? 'soft' : 'main'} onClick={onNew}>Nova Partida</Button>
      <div className="pair"><Button kind="soft" onClick={onRules}>Regras</Button><Button kind="soft" onClick={onSettings}>Configurações</Button></div>
    </nav>
  </main>
);
