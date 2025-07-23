import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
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
});
