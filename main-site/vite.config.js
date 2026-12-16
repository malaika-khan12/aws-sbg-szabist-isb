import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api is proxied to the backend so cookies/CORS "just work".
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } },
  build: { chunkSizeWarningLimit: 800 }, // three.js is lazy-loaded in its own chunk
});
