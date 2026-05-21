import { test, expect } from '@playwright/test'
import {
  resetDatabase,
  seedTestData,
  authenticateByPhone,
  getSlots,
  createBooking,
} from './fixtures/api'
import { loginAsClient, loginAsMaster } from './fixtures/auth'
import {
  prepareForScreenshot,
  stableGoto,
  injectStabilityCSS,
  waitForContentReady,
} from './fixtures/visual'

const IPHONE_SE = { width: 375, height: 812 }

let seed: Awaited<ReturnType<typeof seedTestData>>

test.beforeAll(async () => {
  await resetDatabase()
  seed = await seedTestData()
})

test.beforeEach(async ({ page }) => {
  await prepareForScreenshot(page)
})

test.describe('Desktop', () => {
  test('auth page', async ({ page }) => {
    await stableGoto(page, '/auth')
    await waitForContentReady(page, 'auth-phone-input')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/auth-page.png')
  })

  test('masters catalog', async ({ page }) => {
    await stableGoto(page, '/masters')
    await waitForContentReady(page, `master-card-${seed.masterId}`)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/masters-catalog.png', { fullPage: true })
  })

  test('master profile', async ({ page }) => {
    await stableGoto(page, `/masters/${seed.masterId}`)
    await waitForContentReady(page, 'master-profile-name')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/master-profile.png')
  })

  test('offline page', async ({ page }) => {
    await stableGoto(page, '/~offline')
    await waitForContentReady(page, 'offline-page')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/offline-page.png')
  })

  test('bookings — empty', async ({ page }) => {
    await loginAsClient(page)
    await stableGoto(page, '/bookings')
    await waitForContentReady(page, 'bookings-upcoming-empty')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/bookings-empty.png')
  })

  test('booking sheet', async ({ page }) => {
    await loginAsClient(page)
    await stableGoto(page, `/masters/${seed.masterId}`)
    await waitForContentReady(page, 'master-profile-book-btn')
    await page.getByTestId('master-profile-book-btn').click()
    await waitForContentReady(page, `booking-service-${seed.serviceIds[0]}`)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/booking-sheet.png')
  })

  test('master dashboard', async ({ page }) => {
    await loginAsMaster(page)
    await stableGoto(page, '/master/dashboard')
    await waitForContentReady(page, 'master-dashboard-heading')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/master-dashboard.png', { fullPage: true })
  })

  test('master services', async ({ page }) => {
    await loginAsMaster(page)
    await stableGoto(page, '/master/services')
    await waitForContentReady(page, 'master-services-heading')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/master-services.png', { fullPage: true })
  })

  test('master bookings', async ({ page }) => {
    await loginAsMaster(page)
    await stableGoto(page, '/master/bookings')
    await waitForContentReady(page, 'master-bookings-heading')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('desktop/master-bookings.png', { fullPage: true })
  })
})

test.describe('Mobile', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(IPHONE_SE)
  })

  test('auth page', async ({ page }) => {
    await stableGoto(page, '/auth')
    await waitForContentReady(page, 'auth-phone-input')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('mobile/auth-page.png')
  })

  test('masters catalog', async ({ page }) => {
    await stableGoto(page, '/masters')
    await waitForContentReady(page, `master-card-${seed.masterId}`)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('mobile/masters-catalog.png', { fullPage: true })
  })

  test('master profile', async ({ page }) => {
    await stableGoto(page, `/masters/${seed.masterId}`)
    await waitForContentReady(page, 'master-profile-name')
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('mobile/master-profile.png')
  })
})

test.describe('Components', () => {
  test('booking card — pending', async ({ page }) => {
    const clientToken = (await authenticateByPhone(seed.clientPhone)).accessToken
    const slots = await getSlots(seed.masterId, '2026-03-16', seed.serviceIds[0]!)
    test.skip(slots.length === 0, 'No available slots')
    const booking = await createBooking(
      clientToken,
      seed.masterId,
      seed.serviceIds[0]!,
      slots[0]!.startsAt,
    )
    await loginAsClient(page)
    await stableGoto(page, '/bookings')
    await waitForContentReady(page, `booking-card-${booking.id}`)
    await injectStabilityCSS(page)
    const card = page.getByTestId(`booking-card-${booking.id}`)
    await expect(card).toHaveScreenshot('component/booking-card-pending.png')
  })

  test('booking card — confirmed', async ({ page }) => {
    const clientToken = (await authenticateByPhone(seed.clientPhone)).accessToken
    const slots = await getSlots(seed.masterId, '2026-03-16', seed.serviceIds[0]!)
    test.skip(slots.length === 0, 'No available slots')
    const booking = await createBooking(
      clientToken,
      seed.masterId,
      seed.serviceIds[0]!,
      slots[0]!.startsAt,
    )
    const masterToken = (await authenticateByPhone(seed.masterPhone, 'MASTER')).accessToken
    await fetch(`http://localhost:8080/api/v1/app/bookings/${booking.id}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${masterToken}` },
    })
    await loginAsClient(page)
    await stableGoto(page, '/bookings')
    await waitForContentReady(page, `booking-card-${booking.id}`)
    await injectStabilityCSS(page)
    const card = page.getByTestId(`booking-card-${booking.id}`)
    await expect(card).toHaveScreenshot('component/booking-card-confirmed.png')
  })

  test('booking sheet — mobile (drawer)', async ({ page }) => {
    await page.setViewportSize(IPHONE_SE)
    await loginAsClient(page)
    await stableGoto(page, `/masters/${seed.masterId}`)
    await waitForContentReady(page, 'master-profile-book-btn')
    await page.getByTestId('master-profile-book-btn').click()
    await waitForContentReady(page, `booking-service-${seed.serviceIds[0]}`)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('component/booking-sheet-mobile.png')
  })

  test('booking sheet — desktop (sheet)', async ({ page }) => {
    await loginAsClient(page)
    await stableGoto(page, `/masters/${seed.masterId}`)
    await waitForContentReady(page, 'master-profile-book-btn')
    await page.getByTestId('master-profile-book-btn').click()
    await waitForContentReady(page, `booking-service-${seed.serviceIds[0]}`)
    await injectStabilityCSS(page)
    await expect(page).toHaveScreenshot('component/booking-sheet-desktop.png')
  })

  test('master card — desktop', async ({ page }) => {
    await stableGoto(page, '/masters')
    await waitForContentReady(page, `master-card-${seed.masterId}`)
    await injectStabilityCSS(page)
    const card = page.getByTestId(`master-card-${seed.masterId}`)
    await expect(card).toHaveScreenshot('component/master-card.png')
  })

  test('master card — mobile', async ({ page }) => {
    await page.setViewportSize(IPHONE_SE)
    await stableGoto(page, '/masters')
    await waitForContentReady(page, `master-card-${seed.masterId}`)
    await injectStabilityCSS(page)
    const card = page.getByTestId(`master-card-${seed.masterId}`)
    await expect(card).toHaveScreenshot('component/master-card-mobile.png')
  })
})
