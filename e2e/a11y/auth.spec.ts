import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * W7.2-followup — axe-core a11y smoke for /auth.
 *
 * Auth is the gate to literally everything; a11y issues here lock
 * out keyboard-only or screen-reader users at the front door. The
 * page uses PhoneInput (custom input + country picker) and OTP
 * entry — both rich-interaction surfaces.
 *
 * `fixme` until W7.1 cleanup is verified against axe. PhoneInput's
 * Sheet-based country picker historically generates the most
 * axe-noise (focus trap, ARIA naming).
 */
test.describe.fixme('a11y: auth', () => {
  test('auth phone-entry step has no critical/serious axe violations', async ({ page }) => {
    await page.goto('/auth')
    await page.waitForSelector('[data-testid="auth-phone-input"]', { timeout: 5_000 })

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )

    expect(
      blockers,
      `Auth phone-step critical/serious a11y violations:\n${blockers
        .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
        .join('\n')}`,
    ).toEqual([])
  })

  test('auth country picker has no critical/serious axe violations when open', async ({ page }) => {
    await page.goto('/auth')
    await page.waitForSelector('[data-testid="auth-country-picker-btn"]', { timeout: 5_000 })

    await page.getByTestId('auth-country-picker-btn').click()
    // Sheet animates in — wait for the heading instead of an arbitrary timeout.
    await page.getByText('Выберите страну').waitFor({ timeout: 3_000 })

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    const blockers = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )

    expect(
      blockers,
      `Auth country-picker critical/serious a11y violations:\n${blockers
        .map((v) => `  • [${v.impact}] ${v.id}: ${v.help}`)
        .join('\n')}`,
    ).toEqual([])
  })
})
