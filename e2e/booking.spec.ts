import { test, expect } from '@playwright/test'
import { resetDatabase, seedTestData, createBooking, getSlots } from './fixtures/api'
import { loginAsClient } from './fixtures/auth'

/** Return YYYY-MM-DD of the next Monday from today. */
function nextMonday(): string {
  const d = new Date()
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
  // Wave 11a — split always returns at least one element.
  return d.toISOString().split('T')[0]!
}

test.describe('Bookings', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('bookings page renders with heading and tabs', async ({ page }) => {
    await seedTestData()
    await loginAsClient(page)

    await page.goto('/bookings')

    await expect(page.getByTestId('bookings-heading')).toBeVisible()
    await expect(page.getByTestId('bookings-upcoming-tab')).toBeVisible()
    await expect(page.getByTestId('bookings-history-tab')).toBeVisible()
  })

  test('empty bookings shows placeholder', async ({ page }) => {
    await seedTestData()
    await loginAsClient(page)

    await page.goto('/bookings')

    await expect(page.getByTestId('bookings-upcoming-empty')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('bookings-upcoming-empty')).toContainText('Нет предстоящих записей')
  })

  test('full booking flow: service → date → slot → confirm → done', async ({ page }) => {
    const seed = await seedTestData()
    await loginAsClient(page)

    // Navigate to master profile
    await page.goto(`/masters/${seed.masterId}`)
    await expect(page.getByTestId('master-profile-book-btn')).toBeVisible({ timeout: 10_000 })

    // Open booking sheet
    await page.getByTestId('master-profile-book-btn').click()

    // Step 1: Select first service
    const serviceBtn = page.getByTestId(`booking-service-${seed.serviceIds[0]!}`)
    await expect(serviceBtn).toBeVisible({ timeout: 5_000 })
    await serviceBtn.click()

    // Step 2: Pick a date (next Monday, within Mon-Fri schedule)
    const dateInput = page.getByTestId('booking-date-input')
    await expect(dateInput).toBeVisible({ timeout: 5_000 })
    await dateInput.fill(nextMonday())
    await page.getByTestId('booking-date-next-btn').click()

    // Step 3: Pick a time slot
    const slotBtn = page.getByTestId('booking-slot-btn').first()
    await expect(slotBtn).toBeVisible({ timeout: 10_000 })
    await slotBtn.click()

    // Step 4: Confirm
    const confirmBtn = page.getByTestId('booking-confirm-btn')
    await expect(confirmBtn).toBeVisible()
    await confirmBtn.click()

    // Step 5: Done screen
    await expect(page.getByTestId('booking-done')).toBeVisible({ timeout: 10_000 })
  })

  test('booking appears in list and can be cancelled', async ({ page }) => {
    const seed = await seedTestData()
    const { accessToken } = await loginAsClient(page)

    // Create booking via API
    const monday = nextMonday()
    // Wave 11a — `seed.serviceIds` always has at least one entry per the
    // fixture seed; `slots.length > 0` assert proves `slots[0]` is
    // defined for the subsequent createBooking call.
    const slots = await getSlots(seed.masterId, monday, seed.serviceIds[0]!)
    expect(slots.length).toBeGreaterThan(0)

    const booking = await createBooking(
      accessToken,
      seed.masterId,
      seed.serviceIds[0]!,
      slots[0]!.startsAt,
    )

    // Navigate to bookings
    await page.goto('/bookings')

    // Booking card should be visible
    const card = page.getByTestId(`booking-card-${booking.id}`)
    await expect(card).toBeVisible({ timeout: 10_000 })
    await expect(card.getByTestId('booking-card-master')).toHaveText('Test Master')
    await expect(card.getByTestId('booking-card-status')).toContainText('Ожидает подтверждения')

    // Cancel booking
    await card.getByTestId('booking-card-cancel-btn').click()

    // Cancelled booking moves from upcoming to history tab
    await expect(card).not.toBeVisible({ timeout: 10_000 })

    // Switch to history tab and verify the cancelled status
    await page.getByTestId('bookings-history-tab').click()
    const historyCard = page.getByTestId(`booking-card-${booking.id}`)
    await expect(historyCard).toBeVisible({ timeout: 10_000 })
    await expect(historyCard.getByTestId('booking-card-status')).toContainText('Отменена')
  })
})
