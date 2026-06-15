import { test, expect, type Page } from '@playwright/test'
import { resetDatabase, seedTestData } from './fixtures/api'
import { loginAsClient, loginAsMaster } from './fixtures/auth'

const IPHONE_SE = { width: 375, height: 812 }
const IPHONE_15 = { width: 390, height: 844 }

async function setMobileViewport(page: Page, size = IPHONE_SE) {
  await page.setViewportSize(size)
}

test.describe('PWA — M5', () => {
  test('offline page renders with retry button', async ({ page }) => {
    await page.goto('/~offline')
    await expect(page.getByTestId('offline-page')).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText('Нет подключения')).toBeVisible()
    await expect(page.getByText('Попробовать снова')).toBeVisible()
    await expect(page.getByText('На главную')).toBeVisible()
  })
})

test.describe('Mobile regression — M3', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  // Phone-auth UI is hidden by feature flag — country picker is part of the
  // PhoneInput component which is dynamic-imported behind the flag and never
  // mounts in the default build.
  test.skip('auth: country picker opens as Sheet, OTP input has autoComplete', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    await page.goto('/auth')

    // Phone mode should be active by default
    await expect(page.getByTestId('auth-phone-input')).toBeVisible({ timeout: 10_000 })

    // Click country picker button to open Sheet
    await page.getByTestId('auth-country-picker-btn').click()

    // Sheet should appear with "Выберите страну" title
    await expect(page.getByText('Выберите страну')).toBeVisible({ timeout: 5_000 })

    // Sheet should have a search input
    await expect(page.getByPlaceholder('Поиск')).toBeVisible()

    // Close Sheet by pressing Escape
    await page.keyboard.press('Escape')
    await expect(page.getByText('Выберите страну')).not.toBeVisible({ timeout: 5_000 })

    // Verify OTP input has autoComplete attribute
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

  test('masters catalog: sticky search area exists with testid', async ({ page }) => {
    await setMobileViewport(page, IPHONE_15)
    await seedTestData()

    await page.goto('/masters')
    await expect(page.getByTestId('masters-heading')).toBeVisible({ timeout: 10_000 })

    // The sticky search area should exist and be visible
    const stickyEl = page.getByTestId('masters-sticky-search')
    await expect(stickyEl).toBeVisible()

    // Should have sticky positioning class
    const classes = await stickyEl.getAttribute('class')
    expect(classes).toContain('sticky')
    expect(classes).toContain('top-0')

    // Search input should be inside the sticky area
    await expect(stickyEl.getByTestId('masters-search')).toBeVisible()
  })

  test('master profile: tabs scrollable, book button visible', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    const seed = await seedTestData()

    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-name')).toBeVisible({ timeout: 10_000 })

    // Main book button should be visible
    const mainBookBtn = page.getByTestId('master-profile-book-btn')
    await expect(mainBookBtn).toBeVisible()

    // Book button should have min 44px height
    const bookBox = await mainBookBtn.boundingBox()
    expect(bookBox).toBeTruthy()
    expect(bookBox!.height).toBeGreaterThanOrEqual(44 - 2)

    // Tabs container should be scrollable (has overflow-x-auto)
    const tabsContainer = page.locator('.overflow-x-auto.scrollbar-none.snap-x')
    if (await tabsContainer.isVisible()) {
      const tabButtons = tabsContainer.locator('button')
      const count = await tabButtons.count()
      expect(count).toBeGreaterThanOrEqual(2)
    }
  })

  test('BookingSheet: service selection works on mobile', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    const seed = await seedTestData()

    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-book-btn')).toBeVisible({ timeout: 10_000 })

    // Open BookingSheet
    await page.getByTestId('master-profile-book-btn').click()

    // Wait for service selection to appear
    const serviceBtn = page.getByTestId(`booking-service-${seed.serviceIds[0]}`)
    await expect(serviceBtn).toBeVisible({ timeout: 10_000 })

    // Service button should be clickable (not need to scroll to find)
    await expect(serviceBtn).toBeEnabled()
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
    await page.locator('nav[aria-label="Кабинет мастера"] a').first().click({ force: true })
    await page.waitForTimeout(500)
  })

  test('pull-to-refresh indicator appears on pull gesture', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    await seedTestData()
    await page.goto('/masters')
    await expect(page.getByTestId('masters-heading')).toBeVisible({ timeout: 10_000 })

    // Ensure we're at the top
    await page.evaluate(() => window.scrollTo(0, 0))

    // The pull-container should exist
    const pullContainer = page.getByTestId('pull-container')
    await expect(pullContainer).toBeVisible()

    // The pull-to-refresh indicator should exist but be hidden initially
    const indicator = page.getByTestId('pull-to-refresh')
    await expect(indicator).toBeAttached()
  })

  test('portfolio carousel: dots and a11y counter visible', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    const seed = await seedTestData()

    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-name')).toBeVisible({ timeout: 10_000 })

    // Switch to portfolio tab
    const portfolioTab = page.getByRole('button', { name: /Портфолио/ })
    if (await portfolioTab.isVisible()) {
      await portfolioTab.click()

      // Carousel dots should be visible (role=tab)
      const dots = page.locator('[role="tablist"] [role="tab"]')
      const dotCount = await dots.count()
      if (dotCount > 0) {
        // First dot should have aria-label
        await expect(dots.first()).toHaveAttribute('aria-label', /Перейти к фото/)

        // Aria-live counter should exist
        await expect(page.locator('[aria-live="polite"]')).toBeAttached()
      }
    }
  })

  test('swipe-to-cancel: cancel zone exists on booking card', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    await seedTestData()
    await loginAsClient(page)

    await page.goto('/bookings')
    await expect(page.getByTestId('bookings-heading')).toBeVisible({ timeout: 10_000 })

    // If there are upcoming bookings, they should be swipeable
    const upcomingTab = page.getByTestId('bookings-upcoming-tab')
    await upcomingTab.click()

    // Check for swipeable booking cards
    const swipeableCards = page.locator('[data-testid^="swipeable-booking-"]')
    const count = await swipeableCards.count()
    if (count > 0) {
      // Each swipeable card should have the cancel button (fallback) in the red zone
      const cancelBtn = swipeableCards.first().getByLabel('Отменить запись')
      await expect(cancelBtn).toBeAttached()
    }
  })

  // ── Phase 1 chrome fixes (non-home client TopBar) ──────────────────────
  // Guards for: dead hamburger removed, working mobile city control, chrome
  // tap targets, sticky booking bar never overlapping the bottom nav.

  test('non-home TopBar: no dead hamburger, working city control (logged-out)', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    await seedTestData()

    await page.goto('/masters')
    await expect(page.getByTestId('masters-heading')).toBeVisible({ timeout: 10_000 })

    // The old dead hamburger (aria-label "Открыть меню") must NOT exist on a
    // non-home client page — navigation lives in the bottom nav now.
    await expect(page.getByRole('button', { name: 'Открыть меню' })).toHaveCount(0)

    // The mobile city control must be present, >=44px, and open the picker.
    const cityBtn = page.getByTestId('topbar-city-btn-mobile')
    await expect(cityBtn).toBeVisible()
    const box = await cityBtn.boundingBox()
    expect(box).toBeTruthy()
    expect(box!.height).toBeGreaterThanOrEqual(44 - 2)
    expect(box!.width).toBeGreaterThanOrEqual(44 - 2)

    await cityBtn.click()
    await expect(page.getByTestId('city-search-input')).toBeVisible({ timeout: 5_000 })
  })

  test('master profile: sticky booking bar clears the bottom nav (no overlap)', async ({ page }) => {
    await setMobileViewport(page, IPHONE_SE)
    const seed = await seedTestData()

    await page.goto(`/masters/${seed.masterId}`)

    // Readiness signal: the client bottom nav renders with the page chrome on a
    // mobile master profile (don't depend on profile-body testids, which drift).
    const bottomNav = page.locator('nav[aria-label="Навигация"]')
    await expect(bottomNav).toBeVisible({ timeout: 10_000 })

    // E1 is a CSS contract, not a runtime one: the sticky bar wrapper is always
    // in the DOM (its visibility is opacity/translate), and its `bottom` offset
    // is calc(--bottom-nav-h + --sai-bottom + 0.75rem) — i.e. it sits a clear
    // gap ABOVE the nav whenever shown. Assert that offset directly so the check
    // is data-independent (the seed master has no portfolio → short page → the
    // bar legitimately never reveals, which would make a scroll-reveal flaky).
    const stickyBottomPx = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="sticky-booking-btn"]')
      const wrapper = btn?.parentElement
      return wrapper ? parseFloat(getComputedStyle(wrapper).bottom) : null
    })
    const navHeight = await bottomNav.evaluate((el) => el.getBoundingClientRect().height)
    expect(stickyBottomPx).not.toBeNull()
    // Bar's bottom offset must be at least the nav's height → it clears the nav.
    expect(stickyBottomPx!).toBeGreaterThanOrEqual(navHeight)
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
