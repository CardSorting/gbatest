import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

// Custom plugin to handle WASM files
const wasmPlugin = () => ({
  name: 'wasm',
  load(id: string) {
    if (id.endsWith('.wasm')) {
      return `export default "${id}";`;
    }
  },
});

// Custom plugin to copy only essential files and selected ROM files
const copyRomsPlugin = () => ({
  name: 'copy-roms',
  writeBundle() {
    const publicDir = 'public';
    const distDir = 'dist';
    
    // Essential non-ROM files that must be copied
    const essentialFiles = [
      'IodineGBAAudioGlueCode.js',
      'XAudioServer.js',
      'gba_bios.bin',
      'resampler.js',
      'manifest.json',
      'sw.js'
    ];
    
    // Since we have plenty of space (211MB < 1GB), include all ROMs for better UX
    const allROMs = readdirSync(publicDir).filter(file => 
      file.endsWith('.gba') || file.endsWith('.gbc')
    );
    
    const allFilesToCopy = [...essentialFiles, ...allROMs];
    
    try {
      let copiedCount = 0;
      let totalSize = 0;
      let romCount = 0;
      
      allFilesToCopy.forEach((fileName: string) => {
        const srcPath = join(publicDir, fileName);
        const destPath = join(distDir, fileName);
        try {
          copyFileSync(srcPath, destPath);
          const stats = statSync(destPath);
          totalSize += stats.size;
          copiedCount++;
          
          if (fileName.endsWith('.gba') || fileName.endsWith('.gbc')) {
            romCount++;
            console.log(`✓ ROM: ${fileName} (${(stats.size / 1024 / 1024).toFixed(1)}MB)`);
          } else {
            console.log(`✓ File: ${fileName} (${(stats.size / 1024).toFixed(1)}KB)`);
          }
        } catch (err) {
          console.warn(`✗ Failed to copy ${fileName}:`, err);
        }
      });
      
      console.log(`\n📦 Build Summary:`);
      console.log(`   Essential files: ${essentialFiles.length} files (emulator dependencies)`);
      console.log(`   ROM files: ${romCount} games (all games included for instant loading)`);
      console.log(`   Total: ${romCount} ROMs + ${essentialFiles.length} files = ${copiedCount} files (${(totalSize / 1024 / 1024).toFixed(1)}MB)`);
      console.log(`   GitHub Pages usage: ${(totalSize / 1024 / 1024 / 1024).toFixed(1)}GB / 1.0GB limit (${Math.round((totalSize / 1024 / 1024 / 1024) * 100)}%)\n`);
    } catch (err) {
      console.warn('Failed to copy files:', err);
    }
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), wasmPlugin(), copyRomsPlugin()],
  base: '/gbatest/',
  publicDir: false, // Disable automatic public directory copying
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
    minify: 'esbuild',
    rollupOptions: {
      external: [],
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.wasm')) {
            return 'assets/[name][extname]';
          }
          if (assetInfo.name && (assetInfo.name.endsWith('.gba') || assetInfo.name.endsWith('.gbc'))) {
            return '[name][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
        manualChunks: {
          vendor: ['react', 'react-dom'],
          emulator: ['@thenick775/mgba-wasm']
        }
      },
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
  },
  optimizeDeps: {
    exclude: ['@thenick775/mgba-wasm'],
  },
  assetsInclude: ['**/*.wasm'],
});
