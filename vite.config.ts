import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // In development the API is reached through the same origin, so CORS never gets in the way.
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  worker: { format: 'es' },
});
