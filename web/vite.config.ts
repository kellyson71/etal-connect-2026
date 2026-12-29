import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Cada página é um HTML próprio. Endereços relativos: a mesma montagem serve na raiz, em /e/<slug>/ e em domínio próprio.
const paginas = ['painel', 'inscricao', 'apresentacao'].filter((p) => existsSync(resolve(__dirname, `${p}.html`)));

export default defineConfig({
  base: './',
  plugins: [react(), tailwind(), {
    // O painel mora em /painel/<evento>/<área>, sempre na raiz do site: lá os arquivos precisam de endereço absoluto.
    name: 'painel-na-raiz', enforce: 'post',
    transformIndexHtml: { order: 'post', handler: (html, { path }) => (path.endsWith('painel.html') ? html.replace(/(src|href)="\.?\/?(web\/|config\.js)/g, '$1="/$2') : html) },
  }],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  build: {
    outDir: 'dist',
    assetsDir: 'web',
    rollupOptions: { input: Object.fromEntries(paginas.map((p) => [p, resolve(__dirname, `${p}.html`)])) },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:8011', '^/e/[^/]+/(api|q)/': 'http://127.0.0.1:8011' } },
});
