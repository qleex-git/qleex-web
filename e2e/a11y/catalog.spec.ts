import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * W7.2-followup — axe-core a11y smoke for the masters catalog.
 *
 * The catalog is the primary discovery surface; structural a11y
 * regressions here block the booking funnel for screen-reader and
 * keyboard-only users. Asserts on `serious` and `critical` only,
 * matching the home spec.
 *
 * `fixme` keeps the spec discoverable but skipped until the catalog
 * page is verified clean against axe under WCAG 2.1 AA. W7.1
 * (`7ce26c2`) cleared 142 jsx-a11y violations — axe rules overlap
 * but aren't identical (color contrast, ARIA-name correctness,
 * landmark structure). Flip to active `describe` after a verified
 * green run against the dev server.
 */
test.describe.fixme('a11y: catalog', () => {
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
