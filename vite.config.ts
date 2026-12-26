import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// A Vercel build without the API address would deploy a site that cannot reach its server.
if (process.env.VERCEL && !process.env.VITE_API_URL) {
  throw new Error('Set VITE_API_URL (your Render address) in Vercel > Settings > Environment Variables, then redeploy.');
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // In development the API is reached through the same origin, so CORS never gets in the way.
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:4000', ws: true } } },
  worker: { format: 'es' },
  // Keeps copyright notices (comments that start /*!) in the built files.
  build: { rolldownOptions: { output: { comments: { legal: true } } } },
});
