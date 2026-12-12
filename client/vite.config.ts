import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const backend = process.env.BACKEND_URL || 'http://localhost:3001';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Em desenvolvimento o Vite repassa o WebSocket para o backend,
    // assim celulares na mesma rede Wi-Fi conseguem jogar usando o IP da máquina.
    proxy: {
      '/ws': { target: backend, ws: true, changeOrigin: true },
      '/api': { target: backend, changeOrigin: true },
      '/health': { target: backend },
    },
  },
  build: { target: 'es2019' },
});
