import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Locally there is no serverless runtime, so `npm run dev` and `npm run preview` answer
// /api/contributions from a saved snapshot. In production Vercel runs api/contributions.js.
function contributionsFixture() {
  const serve = (req, res, next) => {
    if (!req.url.startsWith('/api/contributions')) return next();
    res.setHeader('Content-Type', 'application/json');
    res.end(readFileSync(new URL('./scripts/fixtures/contributions.json', import.meta.url)));
  };
  return {
    name: 'contributions-fixture',
    // braces matter: a function returned from these hooks is run later as a post-hook
    configureServer(server) {
      server.middlewares.use(serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve);
    },
  };
}

export default defineConfig({
  plugins: [react(), contributionsFixture()],
  server: {
    port: 5173,
    host: true
  }
});
