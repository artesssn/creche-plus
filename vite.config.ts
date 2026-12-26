import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // GitHub Pages publica em /creche-plus/; na Vercel use BASE_PATH=/
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registrado em src/main.tsx, com recarga automática
      workbox: { clientsClaim: true, skipWaiting: true, cleanupOutdatedCaches: true },
      includeAssets: ['favicon.png', 'logo.png', 'mascote.png'],
      manifest: {
        name: 'Creche+',
        short_name: 'Creche+',
        description: 'Encontre creches perto de você, peça vaga e converse com a direção.',
        lang: 'pt-BR',
        theme_color: '#4A5CF4',
        background_color: '#6AECF5',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
})
