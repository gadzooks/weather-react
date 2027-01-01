import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';
import { buildInfo } from './scripts/buildInfo';

export default defineConfig({
  // Settings → About shows what is deployed
  define: { __BUILD_INFO__: JSON.stringify(buildInfo()) },
  build: {
    outDir: 'build',
    // The app, and the landing page: static HTML of its own, served at
    // /welcome/ (docs/LANDING-PAGE.md)
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        welcome: fileURLToPath(new URL('welcome/index.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 3000,
  },
  plugins: [
    react(),
    svgr(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'logo192.png', 'logo512.png'],
      manifest: {
        name: 'Weather Forecast App',
        short_name: 'Weather',
        description: 'Weather forecast visualization app',
        // The dark page colour (--color-bg-primary); index.html and useTheme
        // match the light theme too
        theme_color: '#1a1d26',
        background_color: '#1a1d26',
        display: 'standalone',
        icons: [
          {
            src: 'logo192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'logo512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        // Cache all static assets. webp: the landing page's screenshots
        // (~390 KB), so they show at once and offline, not after a download
        // that races the forecast
        globPatterns: ['**/*.{js,css,html,ico,png,svg,gif,webp,woff2}'],
        // Serve index.html for all navigation requests when offline. Not
        // for the landing page: it is its own page (welcome/index.html,
        // precached above)
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/welcome\//],
        // Runtime caching for API and external resources
        runtimeCaching: [
          {
            // Don't cache API requests - app handles this with localStorage
            urlPattern: /\/forecasts\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});
