import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The three STAFF auth surfaces hand-roll their own per-digit OTP UI (they are
 * deliberately NOT the client `AuthOtpStep` — different surface, different
 * layout). Rendering all three through their auth machinery just to read one
 * attribute costs far more than it proves, so this is a source-level contract:
 * EVERY 6-box OTP input on a staff page must carry the platform autofill hints,
 * or SMS/email code autofill silently stops working on that surface.
 *
 * `AdminAuthPage.staff.test.tsx` additionally asserts the rendered DOM for the
 * admin page, so the contract is anchored to real markup at least once.
 */
const PAGES = ['AdminAuthPage.tsx', 'SupportAuthPage.tsx', 'MasterAuthPage.tsx']

describe('staff OTP inputs — autofill hints', () => {
  it.each(PAGES)('%s hints one-time-code + numeric keypad on every digit box', (file) => {
    const src = readFileSync(join(__dirname, '..', file), 'utf8')

    // A per-digit OTP box is the only `maxLength={1}` input on these pages.
    const boxes = src.split('<input').filter((chunk) => /maxLength=\{1\}/.test(chunk.split('/>')[0] ?? ''))
    expect(boxes.length).toBeGreaterThan(0)

    for (const box of boxes) {
      const attrs = box.split('/>')[0] ?? ''
      expect(attrs).toMatch(/autoComplete="one-time-code"/)
      expect(attrs).toMatch(/inputMode="numeric"/)
    }
  })
})
