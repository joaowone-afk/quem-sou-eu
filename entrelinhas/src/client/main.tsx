import { createRoot } from 'react-dom/client';
import '@fontsource/yeseva-one/latin-400.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './styles.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
