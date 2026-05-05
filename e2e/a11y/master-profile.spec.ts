import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { resetDatabase, seedTestData } from '../fixtures/api'

/**
 * W7.2-followup — axe-core a11y smoke for a public master profile.
 *
 * Picks the first master from the catalog so the spec doesn't rely
 * on a hardcoded vanity slug — slugs change between e2e runs because
 * the seed reset rotates UUIDs.
 *
 * Asserts on `serious` and `critical` only.
 *
 * Status (W7.2-tokens 2026-05-05): color-contrast tokens fixed at
 * design-token layer. Seed wired via `beforeEach` — backend must be
 * on `e2e` profile (CI sets this in `.github/workflows/e2e.yml`).
 * `fixme` lifted; first verified CI run confirms.
 */
test.describe('a11y: master profile', () => {
  test.beforeEach(async () => {
    await resetDatabase()
    await seedTestData()
  })

  test('master profile page has no critical/serious axe violations', async ({ page }) => {
    await page.goto('/masters')
    await page.waitForSelector('[data-testid^="master-card"]', { timeout: 10_000 })

    // First card link → navigate. Profile slug is whatever the seed
    // produced this run.
    const firstCard = page.locator('[data-testid^="master-card"] a').first()
    await firstCard.click()
    await page.waitForLoadState('networkidle')

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )

    expect(
      blockers,
      `Master profile critical/serious a11y violations:\n${blockers
        .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
        .join('\n')}`,
    ).toEqual([])
  })
})
