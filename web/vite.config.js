import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Two pages: index.html is the phone app, host.html is the launcher window on the PC.
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2019', rollupOptions: { input: { index: 'index.html', host: 'host.html' } } },
  server: { proxy: { '/api': 'http://127.0.0.1:5050' } },
});
