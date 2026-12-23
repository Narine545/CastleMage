import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    allowedHosts: ['.e2b.app'],
    headers: { 'Cache-Control': 'no-store' },
  },
  plugins: [
    {
      name: 'preview-cache-policy',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = (req.url || '').split('?')[0];
          const policy = url === '/' || url.endsWith('.html')
            ? 'no-store'
            : url.startsWith('/assets/')
              ? 'public, max-age=31536000, immutable'
              : url.startsWith('/textures/')
                ? 'public, max-age=86400'
                : null;
          if (policy) {
            const orig = res.setHeader.bind(res);
            res.setHeader = (name, val) => orig(name, name.toLowerCase() === 'cache-control' ? policy : val);
            orig('Cache-Control', policy);
          }
          next();
        });
      },
    },
  ],
  preview: {
    host: '0.0.0.0',
    allowedHosts: ['.e2b.app'],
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
