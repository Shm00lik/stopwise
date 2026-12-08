// Real-browser user flows against the production build served by the `preview` container.
// Run: docker compose run --rm e2e   (after `docker compose up -d preview`, or `docker compose run --rm build` to refresh it)
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  outputDir: 'test-results',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    serviceWorkers: 'block', // so page.route sees every request; the service worker has its own check (pwa-check)
    locale: 'en-US',
    timezoneId: 'Asia/Jerusalem',
    geolocation: { latitude: 32.08, longitude: 34.78, accuracy: 10 },
    permissions: ['geolocation'],
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } }, // Safari's engine at iPhone size
    { name: 'android-chromium', use: { ...devices['Pixel 7'] } },
  ],
})
