import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['haq-icon.svg'],
      manifest: {
        name: 'Haq (हक़) — Citizen Guidance & Rights Navigation',
        short_name: 'Haq (हक़)',
        description: 'Voice-friendly Indian citizen guidance and official legal-information navigation assistant.',
        theme_color: '#C2410C',
        background_color: '#FAF7F2',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'hi',
        icons: [
          {
            src: '/haq-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/__\//,
          /^\/sw\.js$/,
          /^\/workbox-/,
          /^\/manifest\.webmanifest$/,
        ],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'icons-vendor': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
