import { defineConfig, devices } from '@playwright/test'

// BASE path must match vite.config.ts const BASE
const BASE = '/rehab-ai-project/'
const PORT = 4173

export default defineConfig({
  testDir: './e2e',
  // Run tests in parallel
  fullyParallel: true,
  // Fail the build on CI if test.only is accidentally committed
  forbidOnly: !!process.env.CI,
  // Retry once on CI
  retries: process.env.CI ? 1 : 0,
  // Reporter
  reporter: process.env.CI ? 'github' : 'list',

  use: {
    // App base URL — vite preview serves the built dist.
    // The app uses HashRouter so routes look like /#/exercise/:id.
    // Tests call page.goto('') to land on root, then navigate via hash.
    baseURL: `http://localhost:${PORT}${BASE}`,
    // Collect traces on failure for debugging
    trace: 'on-first-retry',
  },

  // Start the preview server before running tests.
  // Requires `npm run build` to have been run first.
  webServer: {
    command: 'npm run preview',
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
