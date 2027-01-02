import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// O build gera um único dist/index.html, que roda até aberto direto do disco.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
});
