// Builds each page as one plain script, so tests/full-run.mjs can run it: ENTRY=main or ENTRY=host.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const name = process.env.ENTRY;
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { outDir: `test-pages/${name}`, minify: false, lib: { entry: `src/${name}.jsx`, formats: ['iife'], name: 'FitBalPage', fileName: () => `${name}.js` } },
});
