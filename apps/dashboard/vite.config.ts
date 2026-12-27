import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ command, mode }) => ({
  root: fileURLToPath(new URL('.', import.meta.url)),
  cacheDir: 'node_modules/.vite-' + mode,
  appType: 'mpa',
  base:
    command === 'build' || (command === 'serve' && mode === 'preview')
      ? '/receipts/'
      : '/',
  server: {
    host: '127.0.0.1',
    port: mode === 'cpq' ? 5173 : 5174,
    strictPort: true,
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { sourcemap: false },
}));
