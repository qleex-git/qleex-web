import { test, expect } from '@playwright/test'
import { resetDatabase, seedTestData } from './fixtures/api'
import { loginAsMaster } from './fixtures/auth'
import {
  prepareForScreenshot,
  stableGoto,
  injectStabilityCSS,
  waitForContentReady,
} from './fixtures/visual'
import { VIEWPORTS } from './fixtures/responsive'

/**
 * Visual responsive baselines.
 * Screenshot-only tests for representative routes at key viewports.
 * Run after semantic contract tests (responsive-contracts.spec.ts) are green.
 */

test.beforeAll(async () => {
  await resetDatabase()
  await seedTestData()
})

test.beforeEach(async ({ page }) => {
  await prepareForScreenshot(page)
})

// --- Representative routes × key viewports ---

test.describe('master/bookings', () => {
  test('375px — cards view', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPHONE_SE)
    await loginAsMaster(page)
    await stableGoto(page, '/master/bookings')
    await page.waitForTimeout(2000)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('responsive/bookings-375.png', { fullPage: true })
  })

  test('1440px — table view', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.DESKTOP)
    await loginAsMaster(page)
    await stableGoto(page, '/master/bookings')
    await page.waitForTimeout(2000)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('responsive/bookings-1440.png', { fullPage: true })
  })
})

test.describe('master/services', () => {
  test('375px', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPHONE_SE)
    await loginAsMaster(page)
    await stableGoto(page, '/master/services')
    await page.waitForTimeout(2000)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('responsive/services-375.png', { fullPage: true })
  })

  test('1440px', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.DESKTOP)
    await loginAsMaster(page)
    await stableGoto(page, '/master/services')
    await page.waitForTimeout(2000)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('responsive/services-1440.png', { fullPage: true })
  })
})

test.describe('master/clients', () => {
  test('320px — narrow', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.NARROW_ANDROID)
    await loginAsMaster(page)
    await stableGoto(page, '/master/clients')
    await page.waitForTimeout(2000)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('responsive/clients-320.png')
  })

  test('768px — tablet', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPAD_10TH)
    await loginAsMaster(page)
    await stableGoto(page, '/master/clients')
    await page.waitForTimeout(2000)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('responsive/clients-768.png')
  })
})

test.describe('master/dashboard — device-width regression', () => {
  const DEVICE_WIDTHS = [
    { name: '320-narrow', viewport: VIEWPORTS.NARROW_ANDROID },
    { name: '344-fold-cover', viewport: VIEWPORTS.GALAXY_Z_FOLD_COVER },
    { name: '360-galaxy-s24', viewport: VIEWPORTS.GALAXY_S24 },
    { name: '375-iphone-se', viewport: VIEWPORTS.IPHONE_SE },
    { name: '393-iphone-15', viewport: VIEWPORTS.IPHONE_15 },
    { name: '412-pixel-8', viewport: VIEWPORTS.PIXEL_8 },
    { name: '430-pro-max', viewport: VIEWPORTS.IPHONE_16_PRO_MAX },
    { name: '448-pixel-pro', viewport: VIEWPORTS.PIXEL_9_PRO_XL },
    { name: '768-ipad', viewport: VIEWPORTS.IPAD_10TH },
    { name: '1440-desktop', viewport: VIEWPORTS.DESKTOP },
  ]

  for (const { name, viewport } of DEVICE_WIDTHS) {
    test(`${name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await loginAsMaster(page)
      await stableGoto(page, '/master/dashboard')
      await waitForContentReady(page, 'master-dashboard-heading')
      await injectStabilityCSS(page)
      await expect(page).toHaveScreenshot(`responsive/dashboard-${name}.png`)
    })
  }
})
