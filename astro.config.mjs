import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const WORKER = 'http://localhost:8787';

// Static output. The Worker (src/worker) serves /dist and handles /api/*.
// In `astro dev`, /api is proxied to `wrangler dev` (npm run worker:dev).
export default defineConfig({
  output: 'static',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: WORKER,
          configure: (proxy) => {
            // The Worker only accepts same-origin writes, so present the Worker's own origin.
            proxy.on('proxyReq', (req) => req.setHeader('origin', WORKER));
          },
        },
      },
    },
  },
});
