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
  test('home renders hero heading', async ({ page }) => {
    const response = await page.goto(BASE)
    expect(response?.status(), `home returned ${response?.status()}`).toBe(200)
    // The H1 inside HeroSection is always visible on initial load
    // (the "search input" is `type="text"` inside a Popover that
    // only renders when the user clicks the trigger — not a stable
    // synthetic check). The H1 text is locale-stable; if it ever
    // changes, update this assertion alongside.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({
      timeout: 10_000,
    })
  })

  test('catalog renders cards or empty-state', async ({ page }) => {
    const response = await page.goto(`${BASE}/masters`)
    expect(response?.status(), `catalog returned ${response?.status()}`).toBe(200)
    // MasterCard exposes inner test-ids (`master-card-name`,
    // `master-card-book-btn`) but no outer wrapper — `^=` matches
    // those inner nodes. Empty-state has its own testid. Either
    // path is a healthy render.
    await expect(
      page.locator('[data-testid^="master-card"], [data-testid="masters-empty"]')
        .first(),
    ).toBeVisible({ timeout: 15_000 })
  })

  test('auth page renders mode tabs', async ({ page }) => {
    const response = await page.goto(`${BASE}/auth`)
    expect(response?.status(), `auth returned ${response?.status()}`).toBe(200)
    // Tabs are always present, regardless of phone/email mode.
    // We assert on the phone tab — its testid is stable across
    // releases (used by auth.spec.ts).
    await expect(page.getByTestId('auth-mode-phone')).toBeVisible({
      timeout: 10_000,
    })
  })
})
