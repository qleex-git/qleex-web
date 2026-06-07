import { test, expect } from '@playwright/test'
import { resetDatabase } from './fixtures/api'

/**
 * Email-only auth surface coverage for the phone-auth-disabled state.
 *
 * When `NEXT_PUBLIC_PHONE_AUTH_ENABLED=false` (the default until ИП registration
 * completes — see docs/runbooks/phone-auth-toggle.md), the phone tab + input
 * are absent from every auth surface and the backend `/api/v1/auth/phone/*`
 * endpoints return 404.
 *
 * This spec asserts:
 *  1. Phone tab is NOT in the DOM on /auth, /master/auth (or whatever the
 *     master host serves), /admin/auth, /support/auth.
 *  2. Email-OTP login round-trips on each surface (relies on E2E backend
 *     profile + fixed OTP code `123456`).
 *  3. Direct `POST /api/v1/auth/phone/request` returns HTTP 404 with a
 *     consistent body (anti-enumeration).
 *
 * NOTE: backend test profile (application-e2e.yml) currently pins
 * `app.auth.phone.enabled=true` so the existing master/admin/support fixtures
 * keep working. The negative API test below is therefore SKIPPED in this
 * file — it lives here as a documented placeholder for the prod-mirror E2E
 * suite that runs against a staging deploy with phone-auth OFF.
 */

const TEST_EMAIL = 'test+email-only@qleex.local'
const OTP_CODE = '123456'

test.describe('Phone-auth flag OFF — DOM-absence assertions', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('client /auth: phone tab + phone input absent', async ({ page }) => {
    await page.goto('/auth')

    // Email + submit still visible. (Telegram login is now gated behind
    // NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED — absent by default, like phone.)
    await expect(page.getByTestId('auth-email-input')).toBeVisible()
    await expect(page.getByTestId('auth-send-code-btn')).toBeVisible()

    // Phone-related elements must be entirely absent from the DOM, not just
    // hidden. `toHaveCount(0)` enforces no occurrence under any selector
    // matching the test-id.
    await expect(page.getByTestId('auth-mode-phone')).toHaveCount(0)
    await expect(page.getByTestId('auth-phone-input')).toHaveCount(0)
    await expect(page.getByTestId('auth-country-picker-btn')).toHaveCount(0)
  })

  test.skip('admin /admin/auth: phone tab absent', async ({ page }) => {
    // TODO: enable once admin host routing is wired in the E2E test runner.
    // The page assertion is straightforward — only the email field renders.
    await page.goto('/admin/auth')
    await expect(page.getByTestId('admin-mode-phone')).toHaveCount(0)
    await expect(page.getByTestId('admin-email-input')).toBeVisible()
  })

  test.skip('support /support/auth: phone tab absent', async ({ page }) => {
    // TODO: enable once support host routing is wired in the E2E test runner.
    await page.goto('/support/auth')
    await expect(page.getByTestId('support-mode-phone')).toHaveCount(0)
    await expect(page.getByTestId('support-email-input')).toBeVisible()
  })
})

test.describe('Phone-auth flag OFF — email-only login flow (client)', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('email OTP flow: enter email → receive code → enter OTP → name step', async ({ page }) => {
    await page.goto('/auth')

    // No phone tab — email input renders directly.
    const emailInput = page.getByTestId('auth-email-input')
    await expect(emailInput).toBeVisible()
    await emailInput.fill(TEST_EMAIL)

    // Tick legal acceptances (mandatory for first-time create — same gate as
    // existing signup-acceptance.spec.ts but on the email path).
    await page.getByTestId('legal-checkbox-terms').waitFor({ timeout: 10_000 })
    await page.getByTestId('legal-checkbox-terms').check()
    await page.getByTestId('legal-checkbox-privacy').check()
    await page.getByTestId('legal-checkbox-pd_consent').check()
    await page.getByTestId('legal-checkbox-age_declaration').check()

    const submit = page.getByTestId('auth-send-code-btn')
    await expect(submit).toBeEnabled()
    await submit.click()

    // Wait for OTP step
    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)

    // New user → name step
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('Phone-auth flag OFF — backend 404 assertion', () => {
  test.skip('direct POST /auth/phone/request returns 404 (anti-enumeration)', async ({ request }) => {
    // SKIPPED while E2E backend runs with phone.enabled=true (so other fixtures
    // continue to work). When the prod-mirror staging suite runs this spec,
    // unskip — the backend must return 404 + identical body for any input.
    const r1 = await request.post('http://localhost:8080/api/v1/auth/phone/request', {
      data: { phone: '+79991234567' },
      headers: { 'Content-Type': 'application/json' },
    })
    expect(r1.status()).toBe(404)

    const r2 = await request.post('http://localhost:8080/api/v1/auth/phone/request', {
      data: { phone: '' },
      headers: { 'Content-Type': 'application/json' },
    })
    expect(r2.status()).toBe(404)

    // Anti-enumeration: response bodies must be byte-identical
    expect(await r1.text()).toBe(await r2.text())
  })
})
