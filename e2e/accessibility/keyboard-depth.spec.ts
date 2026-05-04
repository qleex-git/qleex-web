import { test, expect } from '@playwright/test'

/**
 * W7.3-followup — keyboard contracts beyond the basic Tab cycle.
 *
 * Three contracts:
 *   1. Skip-link is present and lands focus on `<main>`.
 *   2. Esc closes an open modal/sheet.
 *   3. ARIA-live region exists and surfaces dynamic announcements
 *      (toast, search-result count) for screen readers.
 *
 * Each test is self-contained: failure of one doesn't cascade.
 *
 * Skip-link is rendered by `app/layout.tsx` (visually-hidden via Tailwind
 * `sr-only`, becomes visible on `:focus`, target = `#main-content`).
 */

test.describe('keyboard: depth', () => {
  test('skip-link is present and moves focus to <main>', async ({ page }) => {
    await page.goto('/')

    // Skip-link is invisible until focused (visually-hidden until :focus).
    // Pressing Tab once from page load should put focus on it.
    await page.keyboard.press('Tab')

    const focused = await page.evaluate(() => {
      const el = document.activeElement
      if (!el) return null
      return {
        tag: el.tagName.toLowerCase(),
        text: el.textContent?.trim() ?? '',
        href: el.getAttribute('href'),
      }
    })

    expect(focused?.tag, 'first Tab should land on the skip-link').toBe('a')
    expect(focused?.href, 'skip-link target').toMatch(/#(main|content)/)
    expect(focused?.text.toLowerCase()).toMatch(/перейти|skip|основ/)

    // Activate the skip-link — Enter on a link follows the href.
    await page.keyboard.press('Enter')

    const afterTarget = await page.evaluate(() => {
      const el = document.activeElement ?? document.querySelector('main')
      return el?.tagName.toLowerCase() ?? null
    })

    expect(afterTarget, 'after Enter, focus or hash-target lands on main').toBe('main')
  })

  test('Esc closes an open Radix Dialog', async ({ page }) => {
    // PhoneInput renders a Popover on desktop and a Sheet on mobile —
    // only the Sheet branch is a Radix Dialog with the
    // `Выберите страну` heading. Force a mobile viewport so the test
    // exercises the Dialog path independent of the browser project's
    // default device profile.
    await page.setViewportSize({ width: 375, height: 667 })

    await page.goto('/auth')
    await page.waitForSelector('[data-testid="auth-country-picker-btn"]', { timeout: 5_000 })
    await page.getByTestId('auth-country-picker-btn').click()

    // Sheet renders the heading once open.
    const heading = page.getByText('Выберите страну')
    await heading.waitFor({ timeout: 3_000 })
    await expect(heading).toBeVisible()

    // Esc must close.
    await page.keyboard.press('Escape')

    // Heading detaches when Sheet closes. Use `not.toBeVisible` with
    // an explicit timeout — Radix exit animation runs ~150ms.
    await expect(heading).not.toBeVisible({ timeout: 2_000 })
  })

  test('ARIA-live region exists for screen-reader announcements', async ({ page }) => {
    await page.goto('/')

    // Sonner toasts mount their own aria-live region; sonner is mocked
    // in unit tests, but in real e2e it renders a `[aria-live]` host.
    // We don't trigger a toast — just assert the structural presence
    // of at least one polite live region somewhere on the page.
    const liveRegions = page.locator('[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"]')

    const count = await liveRegions.count()
    expect(
      count,
      'page must expose at least one ARIA-live region for SR announcements (toast host, status, etc.)',
    ).toBeGreaterThan(0)
  })
})
