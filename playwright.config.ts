import { defineConfig } from '@playwright/test'

const engine =
  process.env.TEST_ENGINE === 'webkit'
    ? 'webkit'
    : process.env.TEST_ENGINE === 'firefox'
      ? 'firefox'
      : 'chromium'
const https = engine === 'webkit'
const baseURL = (https ? 'https' : 'http') + '://127.0.0.1:8797'
export default defineConfig({
  testDir: './tests/browser',
  timeout: 30000,
  expect: { timeout: 6000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  fullyParallel: false,
  use: {
    baseURL,
    browserName: engine,
    ignoreHTTPSErrors: https,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    actionTimeout: 5500,
    navigationTimeout: 12000,
    locale: 'en-CA',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/browser-server.ts',
    url: baseURL + '/api/me',
    reuseExistingServer: false,
    timeout: 45000,
    ignoreHTTPSErrors: https,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
