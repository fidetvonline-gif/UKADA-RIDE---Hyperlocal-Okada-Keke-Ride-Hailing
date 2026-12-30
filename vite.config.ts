import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        globIgnores: ['**/assets/images/**'],
      },
      manifest: {
        id: '/', name: 'UKADA RIDE', short_name: 'UKADA',
        description: 'Okada and keke rides in Ukana, Essien Udim and Ikot Ekpene.',
        theme_color: '#1D4ED8', background_color: '#F3F4F6',
        display: 'standalone', start_url: '/', scope: '/',
        icons: [{ src: '/assets/images/okada-pickup.jpg', sizes: '512x512', type: 'image/jpeg', purpose: 'any' }],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1200 },
});
