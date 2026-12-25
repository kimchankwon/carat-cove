import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5417 },
  preview: { port: 5418 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rolldownOptions: { input: { main: 'index.html', hushfall: 'hushfall/index.html' } } },
});
