import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  // GitHub Pages uses the repository path; Vercel serves from the domain root.
  base: process.env.VERCEL ? '/' : '/ZAVE-N-T-R-O/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
