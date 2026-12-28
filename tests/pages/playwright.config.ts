import { defineConfig } from '@playwright/test'

const remote = process.env.TEST_GITHUB_PAGES === '1'
const baseURL = remote
  ? 'https://sravneet368-del.github.io/vancouver-tonight/'
  : 'http://127.0.0.1:8799/vancouver-tonight/'
export default defineConfig({
  testDir: '.',
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    locale: 'en-CA',
  },
  webServer: remote
    ? undefined
    : {
        cwd: process.cwd(),
        command: 'npm run preview:pages',
        url: baseURL,
        reuseExistingServer: false,
      },
})
