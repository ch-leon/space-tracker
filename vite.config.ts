import { configDefaults, defineConfig } from 'vitest/config'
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
        theme_color: '#2d3a5c',
        background_color: '#f4ecd8',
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
    // The self-hosted Mac is sometimes several times slower than a quiet run.
    // Cafe shifts already needed more than the 5s default; give the suite the same room.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Unit tests always run in local/CI auth mode. Live secrets are for `test:rls` / manual QA.
    env: {
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    },
    // Only this checkout's own tests. Git worktrees for in-flight branches live in BOTH
    // `.worktrees/` and `.claude/worktrees/` (git-ignored). Each has its own node_modules,
    // so collecting them either loads a second React — every hook call then throws — or
    // silently inflates the pass count with a stale copy of the suite. Both are fatal to
    // `npm test` as the gate .agent-loop/checks.yml treats it as.
    // RLS suite needs a live project + service_role — run via `npm run test:rls`.
    exclude: [
      ...configDefaults.exclude,
      '**/.worktrees/**',
      '**/worktrees/**',
      '**/supabase/tests/**',
      'scripts/delivery/tests/**/*.test.mjs',
    ],
  },
})
