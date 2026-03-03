import { test, expect } from '@playwright/test'
import { resetDatabase, seedTestData } from './fixtures/api'
import { loginAsClient } from './fixtures/auth'

test.describe('Error & edge cases', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('unauthenticated user visiting /bookings is redirected to /auth', async ({ page }) => {
    await page.goto('/bookings')

    // Should redirect to /auth with from= param
    await expect(page).toHaveURL(/\/auth/, { timeout: 10_000 })
  })

  test('non-existent master shows not-found state', async ({ page }) => {
    await page.goto('/masters/00000000-0000-0000-0000-000000000000')

    await expect(page.getByTestId('master-profile-not-found')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('master-profile-not-found')).toContainText('Мастер не найден')
  })

  test('CLIENT accessing /master/dashboard is redirected away', async ({ page }) => {
    await seedTestData()
    await loginAsClient(page)

    await page.goto('/master/dashboard')

    // Master layout redirects non-MASTER users to /
    await expect(page).not.toHaveURL(/\/master\/dashboard/, { timeout: 10_000 })
  })

  test('invalid token visiting protected page redirects to /auth', async ({ page }) => {
    // Set garbage token
    await page.goto('/')
    await page.evaluate(() => {
      localStorage.setItem(
        'qleex-auth',
        JSON.stringify({
          state: {
            accessToken: 'invalid.garbage.token',
            refreshToken: 'invalid-refresh',
            user: null,
          },
          version: 0,
        }),
      )
      localStorage.setItem('access_token', 'invalid.garbage.token')
      localStorage.setItem('refresh_token', 'invalid-refresh')
    })

    // Visit protected page — API call will fail with 401, should redirect to /auth
    await page.goto('/bookings')
    await expect(page).toHaveURL(/\/auth/, { timeout: 15_000 })
  })
})
