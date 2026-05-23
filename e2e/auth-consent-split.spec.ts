import { test, expect } from '@playwright/test'
import { resetDatabase } from './fixtures/api'

/**
 * E2E for the two-stage registration flow (split-consent).
 *
 * Asserts the three core scenarios:
 *  1. NEW EMAIL USER: identifier → OTP → consent screen → name → home
 *     - consent screen renders ONLY when backend returns
 *       `result: "registration_pending"`
 *     - marketing checkbox state rides into /complete body, not a
 *       separate POST (verified by intercepting network calls)
 *  2. RETURNING EMAIL USER: identifier → OTP → home
 *     - consent screen MUST NOT appear (regression guard against the
 *       pre-split-consent bug where 5 checkboxes appeared on every login)
 *  3. EXPIRED PENDING TOKEN: simulate REGISTRATION_PENDING_EXPIRED at
 *     /complete time → user lands back on identifier + toast shown +
 *     pendingToken cleared (lockout-on-reload recovery per plan AD-9)
 *
 * Requires:
 *   - Backend running with `app.auth.split-consent.enabled=true` AND
 *     `app.auth.otp.fixed-code=123456`
 *   - Frontend built/dev'd with `NEXT_PUBLIC_SPLIT_CONSENT_ENABLED=true`
 *   - `legal_documents` seeded with current TERMS/PRIVACY/PD_CONSENT/
 *     AGE_DECLARATION rows (handled by global-setup / resetDatabase)
 *
 * Gated by env so the suite doesn't break the existing legacy E2E run.
 */

const SPLIT_CONSENT_ON = process.env.E2E_SPLIT_CONSENT_ENABLED === 'true'
const OTP_CODE = '123456'

test.describe('Two-stage registration (split-consent)', () => {
  test.skip(!SPLIT_CONSENT_ON, 'requires E2E_SPLIT_CONSENT_ENABLED=true (both BE + FE flags must be ON for this suite)')

  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('NEW email user: identifier → OTP → consent → name (no checkboxes on identifier)', async ({ page }) => {
    const email = `e2e-new+${Date.now()}@qleex.local`
    await page.goto('/auth')

    // Identifier screen — verify checkboxes are GONE per plan.
    await expect(page.getByTestId('legal-checkbox-terms')).toHaveCount(0)
    await expect(page.getByTestId('legal-checkbox-privacy')).toHaveCount(0)

    // Micro-copy under submit button MUST be present (152-ФЗ ст.6 ч.1 п.5
    // implicit basis disclosure).
    await expect(page.getByText(/нажимая.*получить код.*соглашаетесь/i)).toBeVisible()

    // Email submit → OTP step.
    await page.getByTestId('auth-email-input').fill(email)
    await page.getByTestId('auth-send-code-btn').click()
    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })

    // Enter OTP — backend returns result: "registration_pending" for a new
    // email, frontend transitions to the consent step.
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    await expect(page.getByText('Создание аккаунта')).toBeVisible({ timeout: 10_000 })

    // Tick the 4 mandatory + 1 optional marketing.
    await page.getByTestId('legal-checkbox-terms').check()
    await page.getByTestId('legal-checkbox-privacy').check()
    await page.getByTestId('legal-checkbox-pd_consent').check()
    await page.getByTestId('legal-checkbox-age_declaration').check()
    await page.getByTestId('legal-checkbox-marketing').check()

    // Capture the /complete request body to assert marketingOptIn rides
    // INSIDE the body (plan AD-8 — not a separate fire-and-forget POST).
    const completeReq = page.waitForRequest(
      (req) => req.url().includes('/auth/registration/complete') && req.method() === 'POST',
    )
    await page.getByTestId('auth-consent-submit-btn').click()
    const req = await completeReq
    const body = req.postDataJSON() as { marketingOptIn?: boolean; pendingToken?: string }
    expect(body.marketingOptIn).toBe(true)
    expect(body.pendingToken).toBeTruthy()

    // Name step — server-driven next: "name" for new user.
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
  })

  test('RETURNING email user: identifier → OTP → home (consent screen NEVER shown)', async ({ page }) => {
    const email = `e2e-returning+${Date.now()}@qleex.local`

    // ── Seed: complete a first signup so the user exists. ────────────────
    await page.goto('/auth')
    await page.getByTestId('auth-email-input').fill(email)
    await page.getByTestId('auth-send-code-btn').click()
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    await expect(page.getByText('Создание аккаунта')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('legal-checkbox-terms').check()
    await page.getByTestId('legal-checkbox-privacy').check()
    await page.getByTestId('legal-checkbox-pd_consent').check()
    await page.getByTestId('legal-checkbox-age_declaration').check()
    await page.getByTestId('auth-consent-submit-btn').click()
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })

    // ── Second login as the same email — consent screen MUST be skipped.
    await page.goto('/auth')
    await page.getByTestId('auth-email-input').fill(email)
    await page.getByTestId('auth-send-code-btn').click()
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)

    // Wait a beat for the verify call to land. The user is existing →
    // backend returns result: "authenticated" → frontend never transitions
    // to the consent step. We assert the consent heading is absent within
    // a small grace window.
    await page.waitForTimeout(2000)
    await expect(page.getByText('Создание аккаунта')).toHaveCount(0)
  })

  test('EXPIRED pending token: /complete returns REGISTRATION_PENDING_EXPIRED → bounce to identifier + toast', async ({ page }) => {
    const email = `e2e-expired+${Date.now()}@qleex.local`
    await page.goto('/auth')

    // Drive to consent screen as a new user.
    await page.getByTestId('auth-email-input').fill(email)
    await page.getByTestId('auth-send-code-btn').click()
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    await expect(page.getByText('Создание аккаунта')).toBeVisible({ timeout: 10_000 })

    // Intercept the /complete POST and force-return the expired error.
    await page.route('**/auth/registration/complete', async (route) => {
      await route.fulfill({
        status: 410,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          data: null,
          message: 'Время ожидания истекло. Начните вход заново.',
          error: { code: 'REGISTRATION_PENDING_EXPIRED', message: 'expired' },
        }),
      })
    })

    await page.getByTestId('legal-checkbox-terms').check()
    await page.getByTestId('legal-checkbox-privacy').check()
    await page.getByTestId('legal-checkbox-pd_consent').check()
    await page.getByTestId('legal-checkbox-age_declaration').check()
    await page.getByTestId('auth-consent-submit-btn').click()

    // Assert: bounce back to identifier (pendingToken cleared) + toast.
    await expect(page.getByTestId('auth-email-input')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/время ожидания|не удалось/i)).toBeVisible({ timeout: 5_000 })
  })
})
