import { test, expect } from '@playwright/test'
import { resetDatabase } from './fixtures/api'

/**
 * T17 — Guardrail 3 (no frontend bypass) E2E coverage.
 *
 * Verifies the legal-acceptance gate end-to-end across UI + API:
 *
 *   1. Frontend half — the submit button stays `disabled` until all 4
 *      mandatory checkboxes are ticked (TERMS + PRIVACY + PD_CONSENT +
 *      AGE_DECLARATION). Once ticked, the same button becomes enabled.
 *
 *   2. Backend half — even if the user bypasses the disabled attribute
 *      via devtools / scripting and POSTs `/api/v1/auth/phone/verify`
 *      directly without `registrationData`, the backend rejects with
 *      HTTP 409 + a BusinessRuleException message. The gate runs in
 *      `AuthService.findOrCreateUserWithLegalGate` and is the same code
 *      path covered exhaustively by `LegalGateServiceTest` (15 cases)
 *      and `AuthControllerLegalGateTest` (31 cases).
 *
 * Setup requires:
 *   - Backend on `e2e` profile (test endpoints enabled, fixed OTP "123456")
 *   - Flyway V39 + V40 applied (legal_documents seeded for ru locale)
 *
 * Test phones:
 *   - +79990001017 / +79990001018 — fresh, never seen → triggers create path
 *   - resetDatabase() at suite start wipes any prior identities
 */
const FRESH_PHONE_DIGITS_UI = '9990001017'
const FRESH_PHONE_API = '+79990001018'
const OTP_CODE = '123456'

test.describe('Signup legal-acceptance gate (T17 / Guardrail 3)', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  // Phone-auth UI is hidden by feature flag — the email path has the same
  // legal-acceptance gate but a different test plan (covered in
  // auth-email-only.spec.ts).
  test.skip('submit button is disabled before any checkbox is ticked', async ({ page }) => {
    await page.goto('/auth')

    // Enter a valid phone — without checkboxes the button must still be disabled.
    const phoneInput = page.getByTestId('auth-phone-input')
    await phoneInput.click()
    await phoneInput.pressSequentially(FRESH_PHONE_DIGITS_UI, { delay: 30 })

    // Wait for legal checkboxes to load (mounted via fetch /public/legal/documents)
    await page.getByTestId('legal-checkbox-terms').waitFor({ timeout: 10_000 })

    const submit = page.getByTestId('auth-send-code-btn')
    await expect(submit).toBeDisabled()
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  test.skip('ticking all 4 mandatory checkboxes enables the submit button', async ({ page }) => {
    await page.goto('/auth')

    const phoneInput = page.getByTestId('auth-phone-input')
    await phoneInput.click()
    await phoneInput.pressSequentially(FRESH_PHONE_DIGITS_UI, { delay: 30 })

    // Wait for the checkbox group to mount with real document IDs
    await page.getByTestId('legal-checkbox-terms').waitFor({ timeout: 10_000 })

    const submit = page.getByTestId('auth-send-code-btn')
    await expect(submit).toBeDisabled()

    // Tick the four mandatory boxes. Marketing (5th) stays unchecked —
    // opt-in by design per 38-ФЗ ст.18.
    await page.getByTestId('legal-checkbox-terms').check()
    await expect(submit).toBeDisabled()
    await page.getByTestId('legal-checkbox-privacy').check()
    await expect(submit).toBeDisabled()
    await page.getByTestId('legal-checkbox-pd_consent').check()
    await expect(submit).toBeDisabled()
    await page.getByTestId('legal-checkbox-age_declaration').check()

    // Only after all 4 mandatory checkboxes are ticked is the button enabled.
    await expect(submit).toBeEnabled()
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  // While phone-auth is gated off at the backend (returns 404), this devtools-
  // bypass test would now fail at the first /auth/phone/request call. Direct
  // 404 assertion lives in auth-email-only.spec.ts as a negative API test.
  test.skip('backend rejects direct verify call without registrationData (devtools bypass)', async ({ page, request }) => {
    // Simulate the canonical Guardrail-3 bypass: attacker / curious user
    // ignores the UI checkboxes entirely and POSTs the verify endpoint
    // directly with a valid OTP. The backend gate must reject regardless
    // of what the frontend rendered.
    //
    // Sequence: request an OTP for a fresh phone (so the backend uses the
    // first-time-create branch on verify), then POST verify WITHOUT the
    // `registrationData` bundle. Backend should answer 409 with the
    // BusinessRuleException message thrown by LegalGateService.
    const requestOtp = await request.post('http://localhost:8080/api/v1/auth/phone/request', {
      data: { phone: FRESH_PHONE_API },
      headers: { 'Content-Type': 'application/json' },
    })
    expect(requestOtp.status(), 'OTP request must succeed').toBeLessThan(400)

    const verify = await request.post('http://localhost:8080/api/v1/auth/phone/verify', {
      data: {
        phone: FRESH_PHONE_API,
        code: OTP_CODE,
        deviceId: 'e2e-bypass-test-device',
        // registrationData intentionally omitted — this is the bypass attempt.
      },
      headers: { 'Content-Type': 'application/json' },
    })

    // Gate maps BusinessRuleException → HTTP 409 via GlobalExceptionHandler.
    expect(verify.status()).toBe(409)
    const body = await verify.json()
    expect(body.success).toBe(false)
    // Message references the missing acceptance — exact wording is the
    // gate's "Регистрация требует принятия пользовательского соглашения
    // и согласия на обработку ПДн" — we assert a substring to allow
    // future copy edits without flaking.
    expect(String(body.error)).toMatch(/принятия|соглас/i)

    // Also touch the page for parity with the other tests so playwright
    // produces a screenshot artifact pointing at /auth when this fails.
    await page.goto('/auth')
  })
})
