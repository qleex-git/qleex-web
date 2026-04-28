import { test, expect } from '@playwright/test'

/**
 * Synthetic smoke — runs every 15 min against production via the
 * `synthetic.yml` GH Actions workflow. Goals:
 *   1. Verify the user-facing routes return 200 + render their hero.
 *   2. NO writes — never logs in, never books, never hits the DB.
 *   3. Cheap — total wall time should stay under ~30s so the check
 *      finishes before the next cron tick.
 *
 * Failures here page on-call via Telegram (see synthetic.yml `notify`
 * step). To debug: run with `BASE_URL=https://qleex.com npx playwright
 * test e2e/synthetic --project=chromium --headed`.
 */

const BASE = process.env.BASE_URL ?? 'https://qleex.com'

test.describe('synthetic smoke', () => {
  test('home renders hero and search bar', async ({ page }) => {
    const response = await page.goto(BASE)
    expect(response?.status(), `home returned ${response?.status()}`).toBe(200)
    // Single load-bearing assertion: the search input is the canonical
    // landing affordance — its absence is a clear regression signal.
    await expect(page.getByRole('searchbox')).toBeVisible({ timeout: 10_000 })
  })

  test('catalog renders and lists masters', async ({ page }) => {
    const response = await page.goto(`${BASE}/masters`)
    expect(response?.status(), `catalog returned ${response?.status()}`).toBe(200)
    // The catalog grid is keyed off `[data-testid^="master-card"]` — same
    // selector used by `catalog.spec.ts`. Either at least one card or the
    // empty-state container must be present (no flicker case where both
    // are absent).
    await expect(
      page.locator('[data-testid^="master-card"], [data-testid="masters-empty"]')
        .first(),
    ).toBeVisible({ timeout: 15_000 })
  })

  test('auth login page renders and shows the OTP entry', async ({ page }) => {
    const response = await page.goto(`${BASE}/auth`)
    expect(response?.status(), `auth returned ${response?.status()}`).toBe(200)
    // OTP-first flow: identifier input is what users see at /auth.
    await expect(page.getByPlaceholder(/телефон|email/i)).toBeVisible({
      timeout: 10_000,
    })
  })
})
