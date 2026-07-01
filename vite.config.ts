import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Baseline PWA registration. Full manifest + icons land in BAK-129.
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Space Tracker',
        short_name: 'Space Tracker',
        display: 'standalone',
        theme_color: '#e8362a',
        background_color: '#f5ead2',
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
  },
})
