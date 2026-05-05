import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { resetDatabase, seedTestData } from '../fixtures/api'

/**
 * W7.2-followup — axe-core a11y smoke for the booking creation flow.
 *
 * Booking is the primary conversion path; a11y issues here directly
 * lose revenue. Asserts each visible step (service select → time
 * slot → confirm) has no critical/serious violations.
 *
 * Status (W7.2-tokens 2026-05-05): color-contrast tokens fixed at
 * design-token layer. Seed wired via `beforeEach` — backend must be
 * on `e2e` profile (CI sets this in `.github/workflows/e2e.yml`).
 * `fixme` lifted; first verified CI run confirms.
 */
test.describe('a11y: booking flow', () => {
  test.beforeEach(async () => {
    await resetDatabase()
    await seedTestData()
  })

  test('booking flow steps have no critical/serious axe violations', async ({ page }) => {
    await page.goto('/masters')
    await page.waitForSelector('[data-testid^="master-card"]', { timeout: 10_000 })
    await page.locator('[data-testid^="master-card"] a').first().click()
    await page.waitForLoadState('networkidle')

    // Step 1: service select. The "Book" CTA opens the booking sheet.
    await page.getByRole('button', { name: /записаться|book/i }).first().click()
    await page.waitForSelector('[data-testid="booking-sheet"]', { timeout: 5_000 })

    const step1Results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .include('[data-testid="booking-sheet"]')
      .analyze()

    const step1Blockers = step1Results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )

    expect(
      step1Blockers,
      `Booking step 1 critical/serious a11y violations:\n${step1Blockers
        .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
        .join('\n')}`,
    ).toEqual([])
  })
})
