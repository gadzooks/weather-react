// playwright.iphone.config.ts
// Layout checks on an iPhone 16 Pro Max, installed to the home screen:
// `yarn test:iphone`. Runs against the dev server (started if it isn't
// running) with a seeded forecast cache, so it needs no API. See
// e2e/iphone/iphone-16-pro-max.spec.ts.

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/iphone',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'iPhone 16 Pro Max',
      use: {
        ...devices['iPhone 16 Pro Max'],
        // The whole screen, as a home-screen app has it (Playwright's size is
        // Safari's, with its toolbars)
        viewport: { width: 440, height: 956 },
      },
    },
  ],
  webServer: {
    command: 'yarn dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120000,
  },
});
