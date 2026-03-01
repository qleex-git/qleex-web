import { test, expect } from '@playwright/test'
import { resetDatabase, seedTestData } from './fixtures/api'

test.describe('Masters catalog', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('masters page renders with heading and search', async ({ page }) => {
    await page.goto('/masters')

    await expect(page.getByTestId('masters-heading')).toBeVisible()
    await expect(page.getByTestId('masters-search')).toBeVisible()
  })

  test('empty catalog shows placeholder', async ({ page }) => {
    await page.goto('/masters')

    await expect(page.getByTestId('masters-empty')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('masters-empty')).toContainText('нет мастеров')
  })

  test('seeded master card visible with name and services', async ({ page }) => {
    const seed = await seedTestData()
    await page.goto('/masters')

    // Wait for the master card to appear
    const card = page.getByTestId(`master-card-${seed.masterId}`)
    await expect(card).toBeVisible({ timeout: 10_000 })

    // Name is displayed
    await expect(card.getByTestId('master-card-name')).toHaveText('Test Master')

    // Services badges are visible
    await expect(card.getByTestId('master-card-services')).toBeVisible()
  })

  test('click card → master profile with services and book button', async ({ page }) => {
    const seed = await seedTestData()
    await page.goto('/masters')

    // Wait for card and click it
    const card = page.getByTestId(`master-card-${seed.masterId}`)
    await expect(card).toBeVisible({ timeout: 10_000 })
    await card.click()

    // Should navigate to profile page
    await expect(page).toHaveURL(new RegExp(`/masters/${seed.masterId}`), { timeout: 10_000 })

    // Profile elements visible
    await expect(page.getByTestId('master-profile-name')).toHaveText('Test Master')
    await expect(page.getByTestId('master-profile-city')).toContainText('Екатеринбург')
    await expect(page.getByTestId('master-profile-book-btn')).toBeVisible()

    // Services tab active by default, services rendered
    await expect(page.getByTestId('master-profile-service-item').first()).toBeVisible()
  })
})
