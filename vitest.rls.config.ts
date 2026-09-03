import { defineConfig } from 'vitest/config'

/** Live-DB RLS isolation suite (BAK-338). Skips when service_role is unset. */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['supabase/tests/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
})
