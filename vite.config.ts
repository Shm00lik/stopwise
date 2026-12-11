/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] }, // the Fredoka files too, so the font is instant and works offline
      manifest: {
        name: 'Stopwise',
        short_name: 'Stopwise',
        display: 'standalone',
        start_url: '.',
        theme_color: '#17182e',
        background_color: '#17182e',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  preview: { allowedHosts: ['.trycloudflare.com'] }, // phone testing via the tunnel service
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['src/test/setup.tsx'] }, // e2e/ is Playwright's
})
