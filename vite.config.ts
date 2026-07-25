import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Space Tracker',
        short_name: 'Space Tracker',
        display: 'standalone',
        theme_color: '#e8362a',
        background_color: '#f5ead2',
        icons: [
          { src: 'app-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'app-icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    // Only this checkout's own tests. `.worktrees/` holds git worktrees for in-flight
    // implementation branches (git-ignored, see .gitignore); each has its own node_modules,
    // so collecting them loads a second React and every hook call throws. Without this,
    // `npm test` reports ~140 phantom failures and stops being a usable gate.
    exclude: ['**/node_modules/**', '**/dist/**', '**/.worktrees/**'],
  },
})
