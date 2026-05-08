/**
 * Verifies the 2026-05-08 deferred login-flow fixes (commit 31df143):
 *   Issue 1 — CrossDomainLink hydration mismatch with ?ctx= URL override
 *   Issue 2 — 2× /me/addresses 401 burst before Zustand persist rehydrates
 *
 * NOT part of the regular e2e suite — run explicitly:
 *   npx playwright test e2e/deferred-login-fix.spec.ts --project=chromium-desktop
 */
import { test, expect } from '@playwright/test'

// Fresh phone per run avoids the local-profile send-code rate limit and means
// we don't need /api/test/reset (which is only mounted in the e2e profile).
// Pattern MUST match the backend's `app.auth.otp.test-phone-pattern`
// (+7999000\d{4}) so the fixed OTP code applies — i.e. 10 input digits
// `999000NNNN` where NNNN is the dynamic suffix.
function freshPhoneDigits(): string {
  const tail = String(Date.now() % 10000).padStart(4, '0')
  return `999000${tail}`
}
const OTP_CODE = '000000'           // matches application-local.yml `app.auth.otp.fixed-code`

interface CapturedConsole {
  type: string
  text: string
}

function attachConsoleCapture(page: import('@playwright/test').Page, capture: CapturedConsole[]) {
  page.on('console', (msg) => capture.push({ type: msg.type(), text: msg.text() }))
  page.on('pageerror', (err) => capture.push({ type: 'pageerror', text: err.message }))
}

function hydrationWarnings(capture: CapturedConsole[]): CapturedConsole[] {
  return capture.filter((c) => {
    const t = c.text.toLowerCase()
    return (
      t.includes('hydrat') ||
      t.includes("server rendered html didn't match") ||
      t.includes('text content does not match server-rendered html')
    )
  })
}

test.describe('Deferred login fix — Issue 1: CrossDomainLink hydration', () => {
  test('home with ?ctx=master does NOT log hydration warnings', async ({ page }) => {
    const capture: CapturedConsole[] = []
    attachConsoleCapture(page, capture)

    await page.goto('/?ctx=master', { waitUntil: 'networkidle' })

    const warnings = hydrationWarnings(capture)
    if (warnings.length > 0) {
      console.error('Captured hydration warnings:', JSON.stringify(warnings, null, 2))
    }
    expect(warnings).toEqual([])
  })

  test('plain home (no override) also clean', async ({ page }) => {
    const capture: CapturedConsole[] = []
    attachConsoleCapture(page, capture)

    await page.goto('/', { waitUntil: 'networkidle' })

    expect(hydrationWarnings(capture)).toEqual([])
  })
})

test.describe('Deferred login fix — Issue 2: post-login /me/addresses', () => {
  test('login → home: at most one 401 burst (was 2× pre-fix)', async ({ page }) => {
    const phoneDigits = freshPhoneDigits()
    const addressesResponses: { url: string; status: number; ts: number }[] = []
    const refreshResponses: { url: string; status: number; ts: number }[] = []
    page.on('response', (res) => {
      const url = res.url()
      const ts = Date.now()
      if (url.includes('/me/addresses')) addressesResponses.push({ url, status: res.status(), ts })
      if (url.includes('/api/auth/refresh')) refreshResponses.push({ url, status: res.status(), ts })
    })

    await page.goto('/auth')

    const phone = page.getByTestId('auth-phone-input')
    await phone.click()
    await phone.pressSequentially(phoneDigits, { delay: 30 })
    await page.getByTestId('auth-send-code-btn').click()

    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    // The recent OTP auto-submit hardening (e3d07e1) makes the implicit submit
    // less aggressive — click the button to make submission deterministic.
    const submitBtn = page.getByRole('button', { name: 'Войти' })
    if (await submitBtn.isVisible().catch(() => false)) {
      await submitBtn.click()
    }

    // New user → name step. Fresh phone digits → always a new user.
    const nameInput = page.getByTestId('auth-name-input')
    try {
      await nameInput.waitFor({ state: 'visible', timeout: 8_000 })
      await nameInput.fill('Smoke User')
      await page.getByTestId('auth-name-submit-btn').click()
    } catch {
      // existing user — already redirected
    }

    await expect(page).not.toHaveURL(/\/auth/, { timeout: 10_000 })
    await page.waitForLoadState('networkidle')

    // Explicitly navigate to home so NearbySection mounts and the
    // useSavedAddresses query is exercised (the original bug surfaced after
    // landing on a page that fetches /me/addresses).
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    // The gating fix means the addresses query fires at most once per mount,
    // and only after Zustand persist rehydrates. Pre-fix observation was
    // 2× 401 + 2× /api/auth/refresh in parallel.
    const t0 = addressesResponses[0]?.ts ?? Date.now()
    console.log('  /me/addresses:', addressesResponses.map((r) => `${r.status}@+${r.ts - t0}ms`).join(', ') || '(none)')
    console.log('  /api/auth/refresh:', refreshResponses.map((r) => `${r.status}`).join(', ') || '(none)')

    // Post-fix invariant: the parallel 401-burst on /me/addresses is gone.
    // Pre-fix observation was 2× /me/addresses 401 in parallel (NearbySection
    // + LocationPicker concurrent mount with useSavedAddresses firing before
    // Zustand persist rehydration). Post-fix the gate eliminates the
    // pre-rehydration mount, so we expect at most one 401 in the worst case.
    const failed401 = addressesResponses.filter((r) => r.status === 401)
    expect(failed401.length, `pre-fix had 2× /me/addresses 401 burst — post-fix observed ${failed401.length}`).toBeLessThanOrEqual(1)

    // Refresh count is a soft observation — pre-fix had 2× failed refreshes
    // (both 401), post-fix sometimes does a boot-time + a reactive refresh.
    // What matters is the user-visible noise, captured by the assertion above.
    console.log(`  summary: ${addressesResponses.length} addresses calls, ${failed401.length} 401-failed; ${refreshResponses.length} refresh calls`)

    await page.screenshot({ path: 'test-results/deferred-fix-home-after-login.png', fullPage: false })
  })
})
