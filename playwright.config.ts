import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
      caret: 'hide',
    },
  },

  globalSetup: './e2e/global-setup.ts',

  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
  },

  projects: [
    {
      name: 'chromium',
      testIgnore: ['visual.spec.ts', 'visual-responsive.spec.ts'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-safari',
      testIgnore: ['visual.spec.ts', 'visual-responsive.spec.ts'],
      use: { ...devices['iPhone 14'] },
    },
    {
      // 375px viewport (iPhone 13 mini is exactly 375×812; Playwright's
      // `iPhone SE` device is the old 320×568 form factor, not what we test).
      // Enforces the no-horizontal-scroll-@375 invariant (RESPONSIVE_CONTRACTS §10).
      name: 'mobile-se',
      testIgnore: ['visual.spec.ts', 'visual-responsive.spec.ts'],
      use: { ...devices['iPhone 13 mini'] },
    },
    {
      name: 'visual',
      testMatch: ['visual.spec.ts', 'visual-responsive.spec.ts'],
      retries: 0,
      use: {
        ...devices['Desktop Chrome'],
        deviceScaleFactor: 2,
        colorScheme: 'light',
        timezoneId: 'UTC',
        locale: 'ru-RU',
      },
      snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
    },
  ],
})
