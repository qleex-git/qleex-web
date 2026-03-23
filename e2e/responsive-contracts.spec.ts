import { test, expect } from '@playwright/test'
import { resetDatabase, seedTestData } from './fixtures/api'
import { loginAsMaster } from './fixtures/auth'
import {
  VIEWPORTS,
  assertNoHorizontalOverflow,
  assertExactOneH1,
  assertCardsModeOnMobile,
  assertTableModeOnDesktop,
  assertPrimaryActionVisible,
  assertModalFocusTrap,
} from './fixtures/responsive'

/**
 * Semantic responsive contract tests.
 * Behavioral assertions (no screenshots) on representative master routes.
 * Validates that responsive primitives (DataSurface, PageHeader, FilterDrawer)
 * behave correctly at key viewport widths.
 */

test.beforeAll(async () => {
  await resetDatabase()
  await seedTestData()
})

// --- master/bookings — DataSurface mode switch ---

test.describe('master/bookings — DataSurface mode switch', () => {
  test('375px: cards visible, table hidden, no overflow, h1 exists', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPHONE_SE)
    await loginAsMaster(page)
    await page.goto('/master/bookings', { waitUntil: 'load' })
    await expect(page.locator('h1')).toBeVisible({ timeout: 10_000 })

    await assertNoHorizontalOverflow(page)
    await assertExactOneH1(page)
    await assertCardsModeOnMobile(page)
  })

  test('1440px: table visible, cards hidden, h1 exists', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.DESKTOP)
    await loginAsMaster(page)
    await page.goto('/master/bookings', { waitUntil: 'load' })
    await expect(page.locator('h1')).toBeVisible({ timeout: 10_000 })

    await assertNoHorizontalOverflow(page)
    await assertExactOneH1(page)
    await assertTableModeOnDesktop(page)
  })
})

// --- master/services — PageHeader + modal ---

test.describe('master/services — PageHeader + modal', () => {
  test('375px: PageHeader visible, h1 exists, add button >= 44px', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPHONE_SE)
    await loginAsMaster(page)
    await page.goto('/master/services', { waitUntil: 'load' })
    await expect(page.locator('h1')).toBeVisible({ timeout: 10_000 })

    await assertNoHorizontalOverflow(page)
    await assertExactOneH1(page)
    await assertPrimaryActionVisible(page, 'master-services-add-btn')
  })

  test('1440px: PageHeader actions inline, h1 exists', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.DESKTOP)
    await loginAsMaster(page)
    await page.goto('/master/services', { waitUntil: 'load' })
    await expect(page.locator('h1')).toBeVisible({ timeout: 10_000 })

    await assertExactOneH1(page)
    await assertPrimaryActionVisible(page, 'master-services-add-btn')
  })

  test('add button opens modal with focus trap', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.DESKTOP)
    await loginAsMaster(page)
    await page.goto('/master/services', { waitUntil: 'load' })
    await expect(page.locator('h1')).toBeVisible({ timeout: 10_000 })

    await assertModalFocusTrap(page, 'master-services-add-btn', 'Новая услуга')
  })
})

// --- master/clients — search + header wrapping ---

test.describe('master/clients — search + header wrapping', () => {
  test('320px: no horizontal overflow, PageHeader wraps', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.NARROW_ANDROID)
    await loginAsMaster(page)
    await page.goto('/master/clients', { waitUntil: 'load' })
    await page.waitForTimeout(2000) // data loading

    await assertNoHorizontalOverflow(page)
    await assertExactOneH1(page)
  })

  test('768px: PageHeader actions inline', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPAD_10TH)
    await loginAsMaster(page)
    await page.goto('/master/clients', { waitUntil: 'load' })
    await page.waitForTimeout(2000)

    await assertNoHorizontalOverflow(page)
    await assertExactOneH1(page)
    await assertPrimaryActionVisible(page, 'export-btn')
  })
})

// --- master/dashboard — density ---

test.describe('master/dashboard — density', () => {
  test('375px: no overflow, h1 exists', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.IPHONE_SE)
    await loginAsMaster(page)
    await page.goto('/master/dashboard', { waitUntil: 'load' })
    await expect(page.getByTestId('master-dashboard-heading')).toBeVisible({ timeout: 10_000 })

    await assertNoHorizontalOverflow(page)
    await assertExactOneH1(page)
  })

  test('1440px: no overflow', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.DESKTOP)
    await loginAsMaster(page)
    await page.goto('/master/dashboard', { waitUntil: 'load' })
    await expect(page.getByTestId('master-dashboard-heading')).toBeVisible({ timeout: 10_000 })

    await assertNoHorizontalOverflow(page)
  })
})

// --- master/schedule — overflow containment ---

test.describe('master/schedule — overflow containment', () => {
  test('320px: no horizontal overflow on body', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.NARROW_ANDROID)
    await loginAsMaster(page)
    await page.goto('/master/schedule', { waitUntil: 'load' })
    await page.waitForTimeout(2000) // schedule calendar rendering

    await assertNoHorizontalOverflow(page)
  })
})
