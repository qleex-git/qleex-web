import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * T18 — axe-core a11y smoke for legal pages, 289-ФЗ stubs, master
 * onboarding wizard, and FNS НПД partner page.
 *
 * Legal pages MUST be accessible (152-ФЗ pd-consent / ЗоЗПП refunds /
 * 289-ФЗ ranking — these documents are part of the legal contract
 * users sign and a screen-reader user has the same right to read them
 * as a sighted one). A regression that drops landmark roles or breaks
 * heading hierarchy on any of these surfaces would silently exclude
 * disabled users from informed consent.
 *
 * Scope:
 *   - Public legal index + 7 doc pages (cookies, refunds, pd-consent,
 *     master-terms, ranking-policy, dispute-procedure, plus /terms +
 *     /privacy at the legacy URLs)
 *   - Master onboarding wizard (/master/signup) and FNS partner page
 *     (/master/fns-partner) — these require an authenticated MASTER
 *     session; marked `test.fixme` until the e2e harness gains a
 *     master-seed fixture (W7.2-followup pattern).
 *
 * Assertion target: WCAG 2.1 AA, critical+serious only. Moderate/minor
 * violations are advisory (see W7.1 jsx-a11y baseline).
 */
const PUBLIC_LEGAL_PAGES: ReadonlyArray<{ path: string; label: string }> = [
  { path: '/legal', label: 'legal index' },
  { path: '/legal/cookies', label: 'cookies policy' },
  { path: '/legal/refunds', label: 'refunds policy (ЗоЗПП ст.32)' },
  { path: '/legal/pd-consent', label: 'pd consent (152-ФЗ ст.9)' },
  { path: '/legal/master-terms', label: 'master terms (НПД/ИП/ООО)' },
  { path: '/legal/ranking-policy', label: 'ranking policy (289-ФЗ)' },
  { path: '/legal/dispute-procedure', label: 'dispute procedure (289-ФЗ)' },
  { path: '/terms', label: 'terms of service' },
  { path: '/privacy', label: 'privacy policy (152-ФЗ ст.18.1)' },
]

test.describe('a11y: public legal pages', () => {
  for (const { path, label } of PUBLIC_LEGAL_PAGES) {
    test(`${label} (${path}) has no critical/serious axe violations`, async ({ page }) => {
      await page.goto(path)
      // Legal pages are static content — wait for main landmark to settle
      // instead of an arbitrary timeout. networkidle covers analytics ping +
      // any module-level fetches in the layout (LegalFooter pulls operator
      // info from /actuator/info on first paint).
      await page.waitForLoadState('networkidle')

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()

      const blockers = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      )

      expect(
        blockers,
        `${label} (${path}) critical/serious a11y violations:\n${blockers
          .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
          .join('\n')}`,
      ).toEqual([])
    })
  }
})

test.describe('a11y: master onboarding & FNS partner', () => {
  // These pages require an authenticated MASTER session and are gated by
  // middleware. The W7.2-followup pattern: `test.fixme` until the e2e
  // harness has a master-seed fixture; once added, drop the fixme and let
  // the first verified CI run lock in the baseline.
  //
  // Tracked under T18-FNS-A11Y in [legal-implementation-2026-05.md]; a
  // proper fixture lives in e2e/fixtures/api.ts next to the existing
  // resetDatabase/seedTestData helpers.

  test.fixme('master signup wizard (/master/signup) — needs auth fixture', async ({ page }) => {
    await page.goto('/master/signup')
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    expect(blockers).toEqual([])
  })

  test.fixme('master FNS partner (/master/fns-partner) — needs auth fixture', async ({ page }) => {
    await page.goto('/master/fns-partner')
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    expect(blockers).toEqual([])
  })
})
