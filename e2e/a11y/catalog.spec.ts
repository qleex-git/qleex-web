import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { resetDatabase, seedTestData } from '../fixtures/api'

/**
 * W7.2-followup — axe-core a11y smoke for the masters catalog.
 *
 * The catalog is the primary discovery surface; structural a11y
 * regressions here block the booking funnel for screen-reader and
 * keyboard-only users. Asserts on `serious` and `critical` only,
 * matching the home spec.
 *
 * Status (W7.2-tokens 2026-05-05):
 *   • Color-contrast blockers in `--raw-text-muted` and
 *     `--raw-text-placeholder` resolved at design-token level.
 *   • Seed wired via `beforeEach` (resetDatabase + seedTestData) —
 *     same pattern as `booking.spec.ts` / `catalog.spec.ts`. Backend
 *     must be on `e2e` profile (CI sets this in `.github/workflows/e2e.yml`).
 *   • `fixme` lifted; first verified CI run confirms.
 */
test.describe('a11y: catalog', () => {
  test.beforeEach(async () => {
    await resetDatabase()
    await seedTestData()
  })

  test('catalog page has no critical/serious axe violations', async ({ page }) => {
    await page.goto('/masters')

    // Wait for first card to render before snapshotting — the page
    // streams cards in; an empty grid would skip most rules.
    await page.waitForSelector('[data-testid^="master-card"]', { timeout: 10_000 })

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      // The CityPicker bottom-sheet uses a portal that may briefly
      // be present even when closed; exclude it from the grid scan
      // so transient mount state doesn't trip rules.
      .exclude('[data-radix-portal]')
      .analyze()

    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )

    expect(
      blockers,
      `Catalog critical/serious a11y violations:\n${blockers
        .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
        .join('\n')}`,
    ).toEqual([])
  })
})
