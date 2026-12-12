import { createGameServer } from './app.js';
import { initDb } from './db.js';

const PORT = Number(process.env.PORT || 3001);

await initDb().catch((e) => console.error('[db] não foi possível conectar:', e.message));
const { http, bank } = createGameServer();
http.listen(PORT, () => {
  console.log(`🎭 QUEM SOU EU? — servidor em http://localhost:${PORT} (${bank.total} personagens, ${bank.categories.length} categorias)`);
});

const shutdown = () => {
  console.log('Encerrando...');
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
