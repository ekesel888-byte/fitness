import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// A GH Pages PROJECT site lives at username.github.io/<repo>/. For a PWA to install
// + launch standalone, base AND manifest start_url/scope must all be that subpath.
// Deployed to GitHub Pages project site github.com/ekesel888-byte/fitness → /fitness/.
// HashRouter handles in-app routing regardless.
const BASE = '/fitness/'   // GH Pages subpath = repo name

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['data/exercises.annotated.json'],
      manifest: {
        name: 'RehabGym', short_name: 'RehabGym',
        theme_color: '#0f172a', background_color: '#0f172a',
        display: 'standalone', start_url: BASE, scope: BASE,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,json}', 'cache/*.gif'],
        maximumFileSizeToCacheInBytes: 7_000_000,
        runtimeCaching: [{
          urlPattern: ({ url }) => url.hostname === 'raw.githubusercontent.com',
          handler: 'CacheFirst',
          options: { cacheName: 'gifs', expiration: { maxEntries: 1500 } },
        }],
      },
    }),
  ],
})
