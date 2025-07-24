import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// Custom plugin to handle WASM files
const wasmPlugin = () => ({
  name: 'wasm',
  load(id: string) {
    if (id.endsWith('.wasm')) {
      return `export default "${id}";`;
    }
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), wasmPlugin()],
  base: '/gbatest/',
  resolve: {
    alias: {
      util: 'util',
    },
  },
  define: {
    'process.env': {},
    'global': 'globalThis',
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      external: [],
    },
  },
  server: {
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    },
    fs: {
      allow: ['..'],
    },
    mimeTypes: {
      '.wasm': 'application/wasm',
    },
  },
  optimizeDeps: {
    exclude: ['@thenick775/mgba-wasm'],
  },
  assetsInclude: ['**/*.wasm'],
});
