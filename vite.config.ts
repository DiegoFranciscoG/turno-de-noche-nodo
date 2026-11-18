import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { cspPlugin } from './vite-plugins/csp.ts';
import { inkPlugin } from './vite-plugins/ink.ts';

export default defineConfig({
  // Rutas relativas: el mismo build sirve en la red local y en GitHub Pages (/<repo>/).
  base: './',
  plugins: [inkPlugin(), cspPlugin(new URL('./config/csp.json', import.meta.url))],
  build: {
    target: 'es2022',
    // Sin URIs data: para fuentes ni imágenes: la CSP se mantiene estricta (R-W03).
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 2048,
    // Página única del juego (se mantiene la lista para agregar páginas, como el informe).
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
      },
    },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/sim/**/*.ts', 'src/save/**/*.ts', 'src/app/**/*.ts'],
      reporter: ['text', 'html'],
      thresholds: { lines: 70, functions: 70, branches: 70, statements: 70 },
    },
  },
});
