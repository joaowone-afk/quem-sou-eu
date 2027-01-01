import { createRoot } from 'react-dom/client';
import { App } from './App';
import { snapshot, type Saved } from './Local';
import './styles.css';

interface Hot {
  data?: { game?: Saved };
  snapshot: (take: () => unknown) => void;
  ready?: (start: (data?: { game?: Saved }) => void) => void;
}

// Quando a página publicada ganha uma versão nova, a partida continua de onde estava.
const hot = (window as { claude?: { hot?: Hot } }).claude?.hot;
const start = (data?: { game?: Saved }) => createRoot(document.getElementById('root')!).render(<App saved={data?.game} />);
hot?.snapshot(() => ({ game: snapshot.current }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);
