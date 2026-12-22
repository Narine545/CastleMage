import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    allowedHosts: ['.e2b.app'],
    headers: { 'Cache-Control': 'no-store' },
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: ['.e2b.app'],
    headers: { 'Cache-Control': 'no-store' },
  },
  build: {
    target: 'es2020',
    // Framework vendor chunk (Babylon core) is intentionally kept apart from app
    // code: it rarely changes between deploys, so returning visitors parse and
    // cache it independently. Keep the original warning threshold — the split,
    // not a raised limit, removes the misleading monolith warning.
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'babylon-picking', test: /[\/]Culling[\/]ray\.core\.js$/ },
            { name: 'babylon', test: /@babylonjs\/core(?!\/Culling\/ray\.core\.js)/ },
          ],
        },
      },
    },
  },
});
