import { test, expect } from '@playwright/test'
import { resetDatabase, seedTestData, authenticateByPhone, createBooking, getSlots } from './fixtures/api'
import { loginAsMaster } from './fixtures/auth'

/** Return YYYY-MM-DD of the next Monday from today. */
function nextMonday(): string {
  const d = new Date()
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
  // Wave 11a — split always returns at least one element.
  return d.toISOString().split('T')[0]!
}

test.describe('Master cabinet', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('dashboard renders with heading, stats, and quick actions', async ({ page }) => {
    await seedTestData()
    await loginAsMaster(page)

    await page.goto('/master/dashboard')

    await expect(page.getByTestId('master-dashboard-heading')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('master-dashboard-stats')).toBeVisible()
    await expect(page.getByTestId('master-dashboard-actions')).toBeVisible()
  })

  test('master bookings page shows booking and allows confirm', async ({ page }) => {
    const seed = await seedTestData()

    // Create booking as client via API
    const clientTokens = await authenticateByPhone(seed.clientPhone)
    const monday = nextMonday()
    // Wave 11a — `seed.serviceIds` always has at least one entry per the
    // fixture seed; `slots.length > 0` proves `slots[0]` is defined.
    const slots = await getSlots(seed.masterId, monday, seed.serviceIds[0]!)
    expect(slots.length).toBeGreaterThan(0)
    const booking = await createBooking(
      clientTokens.accessToken,
      seed.masterId,
      seed.serviceIds[0]!,
      slots[0]!.startsAt,
    )

    // Login as master and open bookings page
    await loginAsMaster(page)
    await page.goto('/master/bookings')

    await expect(page.getByTestId('master-bookings-heading')).toBeVisible({ timeout: 10_000 })

    // Booking row should be visible with PENDING status
    // Responsive layout renders both mobile card (md:hidden) and desktop table row (hidden md:block)
    // Use :visible pseudo-selector to find the one visible at current viewport
    const row = page.locator(`[data-testid="master-bookings-row-${booking.id}"]:visible`)
    await expect(row).toBeVisible({ timeout: 10_000 })
    await expect(row.getByTestId('master-bookings-row-status')).toContainText('Ожидает')

    // Confirm booking
    await row.getByTestId('master-bookings-confirm-btn').click()

    // Status should change to confirmed
    await expect(row.getByTestId('master-bookings-row-status')).toContainText('Подтверждена', { timeout: 10_000 })
  })

  test('services page lists seeded services', async ({ page }) => {
    await seedTestData()
    await loginAsMaster(page)

    await page.goto('/master/services')

    await expect(page.getByTestId('master-services-heading')).toBeVisible({ timeout: 10_000 })

    // Should show 2 seeded services
    const serviceTitles = page.getByTestId('master-service-title')
    await expect(serviceTitles).toHaveCount(2, { timeout: 10_000 })
  })

  test('master can add a new service', async ({ page }) => {
    await seedTestData()
    await loginAsMaster(page)

    await page.goto('/master/services')
    await expect(page.getByTestId('master-services-heading')).toBeVisible({ timeout: 10_000 })

    // Wait for services data to load before interacting
    await expect(page.getByTestId('master-service-title')).toHaveCount(2, { timeout: 10_000 })

    // Click add button
    await page.getByTestId('master-services-add-btn').click()

    // Fill form
    await expect(page.getByTestId('master-services-form')).toBeVisible()
    await page.getByTestId('master-services-title-input').fill('Manicure')
    await page.getByTestId('master-services-price-input').fill('2000')
    await page.getByTestId('master-services-duration-input').fill('90')

    // Save
    await page.getByTestId('master-services-save-btn').click()

    // Should now show 3 services
    await expect(page.getByTestId('master-service-title')).toHaveCount(3, { timeout: 10_000 })
  })
})
