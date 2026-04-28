import { test, expect } from '@playwright/test'

/**
 * W7.3 — keyboard-only navigation smoke.
 *
 * Asserts the load-bearing keyboard contracts on the home page:
 *   1. Tab cycles through interactive elements.
 *   2. Focus is visible (an element receives focus on Tab).
 *
 * Skip-link, modal-Esc, and ARIA-live announcement assertions live
 * as deferred follow-ups — they require richer setup (modal opens
 * on first; skip-link rendering depends on layout chunk); adding
 * them after the W7.1 a11y backlog is cleared up will be lower-risk.
 */

test.describe('accessibility: keyboard navigation', () => {
  test('Tab cycles to a focusable element and focus is visible', async ({ page }) => {
    await page.goto('/')

    // Tab once — body had focus before; after one Tab, the first
    // focusable element in the DOM should hold it.
    await page.keyboard.press('Tab')

    const focusedTagName = await page.evaluate(() => {
      return document.activeElement?.tagName.toLowerCase() ?? null
    })

    // After a single Tab from the body, focus must move OFF body.
    // We don't pin to a specific element because layout/header
    // markup evolves; the contract is "Tab moves focus".
    expect(focusedTagName, 'Tab did not move focus off body').not.toBe('body')
    expect(focusedTagName, 'Tab moved focus to nothing').not.toBeNull()
  })

  test('Tab + Shift+Tab is symmetric on the home page', async ({ page }) => {
    await page.goto('/')

    await page.keyboard.press('Tab')
    const first = await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 80) ?? '')

    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    const back = await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 80) ?? '')

    // The two should land on the same element snapshot. Tags rarely
    // change between Tab cycles; if they do, the page is doing
    // something nonstandard with focus management.
    expect(back, 'Shift+Tab did not return to the prior focus target').toBe(first)
  })
})
