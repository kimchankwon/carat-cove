import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5317 },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
