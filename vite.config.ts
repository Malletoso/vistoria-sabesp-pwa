import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * No GitHub Pages o app é servido em https://<usuario>.github.io/<repositorio>/.
 * Ajuste VITE_BASE se o repositório tiver outro nome (ex.: VITE_BASE=/meu-repo/ npm run build).
 */
const BASE_PRODUCAO = process.env.VITE_BASE ?? '/vistoria-sabesp-pwa/';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? BASE_PRODUCAO : '/',
  plugins: [
    VitePWA({
      // 'prompt': nunca recarrega sozinho no meio de uma vistoria; o usuário escolhe quando atualizar.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Vistorias Rurais – Água e Esgoto',
        short_name: 'Vistorias',
        description: 'Registro offline de vistorias de sistemas individuais de água e esgoto em área rural.',
        lang: 'pt-BR',
        theme_color: '#0b5394',
        background_color: '#f4f6f9',
        display: 'standalone',
        orientation: 'any',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
