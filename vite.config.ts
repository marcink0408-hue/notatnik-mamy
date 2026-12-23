import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// GitHub Pages: https://marcink0408-hue.github.io/ZESTAWIENIA/
export default defineConfig({
  plugins: [react()],
  base: '/ZESTAWIENIA/',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  server: {
    port: 5173,
    open: true,
  },
});
