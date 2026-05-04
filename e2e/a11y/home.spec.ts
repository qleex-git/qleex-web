import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * W7.2 — axe-core a11y smoke for the home page.
 *
 * Asserts on `serious` and `critical` severities only — `moderate`
 * and `minor` issues live as advisory output today (266 jsx-a11y
 * warnings already documented in W7.1). Once the codebase is
 * compliant, drop the `withTags` filter to assert on all rules.
 *
 * Runs against the dev server via the existing playwright global
 * setup. Headless chromium project covers the assertion target;
 * mobile viewports are intentionally excluded — axe rules are
 * device-agnostic and a single viewport is enough to catch
 * structural issues.
 */

// W7.2-tokens (2026-05-04): VERIFIED CLEAN against dev server.
// Closed:
//   • color-contrast: `--raw-text-muted` 8B7FA8→6E6188 (3.68→5.65:1),
//     `--raw-text-placeholder` B0A4C8→7A6E8D (2.23→4.59:1),
//     `--primary` oklch lightness 0.52→0.46 (4.31→≥4.5:1).
//   • focusable-no-name on CollectionsSection carousel arrow —
//     `aria-label="Все мастера в каталоге"` + `aria-hidden` on svg.
test.describe('a11y: home', () => {
  test('home page has no critical/serious axe violations', async ({ page }) => {
    await page.goto('/')

    const results = await new AxeBuilder({ page })
      // WCAG 2.1 AA covers ~95% of meaningful a11y rules.
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )

    expect(
      blockers,
      `Critical/serious a11y violations:\n${blockers
        .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
        .join('\n')}`,
    ).toEqual([])
  })
})
