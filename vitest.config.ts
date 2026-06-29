import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    environmentMatchGlobs: [['src/**', 'jsdom'], ['scripts/**', 'node']],
    // Exclude Playwright E2E specs — they're run via `npm run e2e`, not vitest
    exclude: ['e2e/**', 'node_modules/**'],
  },
})
