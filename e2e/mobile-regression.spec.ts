import { test, expect, type Page } from '@playwright/test'
import { resetDatabase, seedTestData } from './fixtures/api'
import { loginAsMaster } from './fixtures/auth'

const IPHONE_SE = { width: 375, height: 812 }
const IPHONE_15 = { width: 390, height: 844 }

async function setMobileViewport(page: Page, size = IPHONE_SE) {
  await page.setViewportSize(size)
}

test.describe('Mobile regression — M3', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('auth: country picker opens as Sheet, OTP input has autoComplete', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    await page.goto('/auth')

    // Phone mode should be active by default
    await expect(page.getByTestId('auth-phone-input')).toBeVisible({ timeout: 10_000 })

    // Click on the country flag/selector area to open Sheet
    // The country picker button is next to the phone input
    const countryBtn = page.locator('button').filter({ has: page.locator('.text-xl.leading-none') })
    if (await countryBtn.isVisible()) {
      await countryBtn.click()
    } else {
      // Fallback: click the flag/chevron area within the phone section
      const phoneSection = page.getByTestId('auth-phone-input').locator('..')
      const flagBtn = phoneSection.locator('button').first()
      await flagBtn.click()
    }

    // Sheet should appear with "Выберите страну" title
    await expect(page.getByText('Выберите страну')).toBeVisible({ timeout: 5_000 })

    // Sheet should have a search input
    await expect(page.getByPlaceholder('Поиск')).toBeVisible()

    // Close Sheet by pressing Escape
    await page.keyboard.press('Escape')
    await expect(page.getByText('Выберите страну')).not.toBeVisible({ timeout: 5_000 })

    // Verify OTP input has autoComplete attribute
    // First, go through auth flow to reach OTP step
    const phoneInput = page.getByTestId('auth-phone-input')
    await phoneInput.click()
    await phoneInput.pressSequentially('9990000099', { delay: 50 })
    await page.getByTestId('auth-send-code-btn').click()

    // Wait for OTP step
    const otpInput = page.getByTestId('auth-otp-input')
    await expect(otpInput).toBeVisible({ timeout: 10_000 })

    // Check autoComplete attribute
    await expect(otpInput).toHaveAttribute('autocomplete', 'one-time-code')
  })

  test('masters catalog: sticky search has shadow on scroll', async ({ page }) => {
    await setMobileViewport(page, IPHONE_15)
    await seedTestData()

    await page.goto('/masters')
    await expect(page.getByTestId('masters-heading')).toBeVisible({ timeout: 10_000 })

    // Initially, the sticky area should not have shadow
    const stickyEl = page.locator('.sticky.top-0').first()
    await expect(stickyEl).toBeVisible()

    const initialClasses = await stickyEl.getAttribute('class')
    expect(initialClasses).not.toContain('shadow-sm')

    // Scroll down to trigger IntersectionObserver on sentinel
    await page.evaluate(() => window.scrollTo(0, 200))
    await page.waitForTimeout(500)

    // After scroll, sticky area should have shadow
    const scrolledClasses = await stickyEl.getAttribute('class')
    expect(scrolledClasses).toContain('shadow-sm')
  })

  test('master profile: sticky CTA on scroll, tabs scrollable', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    const seed = await seedTestData()

    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-name')).toBeVisible({ timeout: 10_000 })

    // Main book button should be visible initially
    const mainBookBtn = page.getByTestId('master-profile-book-btn')
    await expect(mainBookBtn).toBeVisible()

    // Tabs container should be scrollable (has overflow-x-auto)
    const tabsContainer = page.locator('.overflow-x-auto.scrollbar-none.snap-x')
    if (await tabsContainer.isVisible()) {
      // Tab buttons should exist
      const tabButtons = tabsContainer.locator('button')
      const count = await tabButtons.count()
      expect(count).toBeGreaterThanOrEqual(2)
    }

    // Scroll down past the book button
    await page.evaluate(() => window.scrollTo(0, 600))
    await page.waitForTimeout(500)

    // Sticky CTA should appear (fixed button at bottom)
    const stickyCta = page.locator('button:text("Записаться")').last()
    if (await stickyCta.isVisible()) {
      const box = await stickyCta.boundingBox()
      expect(box).toBeTruthy()
      // Should be near the bottom of the viewport
      expect(box!.y).toBeGreaterThan(IPHONE_SE.height * 0.6)
    }
  })

  test('BookingSheet: action buttons visible without scroll', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    const seed = await seedTestData()

    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-book-btn')).toBeVisible({ timeout: 10_000 })

    // Open BookingSheet
    await page.getByTestId('master-profile-book-btn').click()

    // Wait for service selection to appear
    const serviceBtn = page.getByTestId(`booking-service-${seed.serviceIds[0]}`)
    await expect(serviceBtn).toBeVisible({ timeout: 5_000 })

    // Select a service
    await serviceBtn.click()

    // Date input should be visible
    await expect(page.getByTestId('booking-date-input')).toBeVisible({ timeout: 5_000 })

    // Check that all interactive elements are within viewport
    const dateInput = page.getByTestId('booking-date-input')
    const dateBox = await dateInput.boundingBox()
    expect(dateBox).toBeTruthy()
    expect(dateBox!.y + dateBox!.height).toBeLessThanOrEqual(IPHONE_SE.height + 50)
  })

  test('master cabinet: bottom nav visible, sidebar hidden on mobile', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    await seedTestData()
    await loginAsMaster(page)

    await page.goto('/master/dashboard')
    await expect(page.getByTestId('master-dashboard-heading')).toBeVisible({ timeout: 10_000 })

    // Bottom nav should be visible on mobile
    const bottomNav = page.locator('nav[aria-label="Кабинет мастера"]')
    await expect(bottomNav).toBeVisible()

    // Sidebar should be hidden on mobile (md:flex = hidden below md)
    const sidebar = page.locator('aside')
    await expect(sidebar).not.toBeVisible()

    // Bottom nav tabs should be clickable
    await page.locator('nav[aria-label="Кабинет мастера"] a').first().click()
    await page.waitForTimeout(500)
  })

  test('all buttons >= 44px height (spot check)', async ({ page }) => {
    await setMobileViewport(page, IPHONE_15)
    const seed = await seedTestData()

    // Check masters page buttons
    await page.goto('/masters')
    await expect(page.getByTestId('masters-heading')).toBeVisible({ timeout: 10_000 })

    // Wait for a master card
    const card = page.getByTestId(`master-card-${seed.masterId}`)
    await expect(card).toBeVisible({ timeout: 10_000 })

    // Check "Записаться" button on MasterCard
    const bookBtn = card.getByTestId('master-card-book-btn')
    if (await bookBtn.isVisible()) {
      const box = await bookBtn.boundingBox()
      expect(box).toBeTruthy()
      expect(box!.height).toBeGreaterThanOrEqual(44 - 2) // 2px tolerance for subpixel
    }

    // Check master profile page buttons
    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-book-btn')).toBeVisible({ timeout: 10_000 })

    const profileBookBtn = page.getByTestId('master-profile-book-btn')
    const profileBox = await profileBookBtn.boundingBox()
    expect(profileBox).toBeTruthy()
    expect(profileBox!.height).toBeGreaterThanOrEqual(44 - 2)

    // Check master cabinet buttons
    await loginAsMaster(page)
    await page.goto('/master/dashboard')
    await expect(page.getByTestId('master-dashboard-heading')).toBeVisible({ timeout: 10_000 })

    // Check action buttons on dashboard
    const actionBtns = page.getByTestId('master-dashboard-actions').locator('button, a')
    const actionCount = await actionBtns.count()
    for (let i = 0; i < Math.min(actionCount, 3); i++) {
      const btn = actionBtns.nth(i)
      if (await btn.isVisible()) {
        const box = await btn.boundingBox()
        if (box) {
          expect(box.height).toBeGreaterThanOrEqual(44 - 2)
        }
      }
    }
  })
})
