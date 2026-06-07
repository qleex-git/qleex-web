import { test, expect } from '@playwright/test'
import { resetDatabase } from './fixtures/api'
import { loginAsClient } from './fixtures/auth'

const TEST_PHONE_DIGITS = '9990000003'
const TEST_EMAIL = 'test+e2e@qleex.local'
const OTP_CODE = '123456'

test.describe('Auth flow', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  // Phone-auth flag is OFF by default until ИП registration completes — see
  // docs/runbooks/phone-auth-toggle.md. Phone tab + input are absent from the
  // DOM in the default build; the matching DOM-absence assertions live in
  // auth-email-only.spec.ts.
  // NOTE: the auth-mode-telegram assertion below also requires
  // NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED=true (Telegram login is flag-gated, off
  // by default).
  test.skip('auth page renders with phone input and mode tabs', async ({ page }) => {
    await page.goto('/auth')

    await expect(page.getByTestId('auth-mode-phone')).toBeVisible()
    await expect(page.getByTestId('auth-mode-email')).toBeVisible()
    await expect(page.getByTestId('auth-phone-input')).toBeVisible()
    await expect(page.getByTestId('auth-send-code-btn')).toBeVisible()
    await expect(page.getByTestId('auth-mode-telegram')).toBeVisible()
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  test.skip('phone OTP flow: enter phone → receive code → enter OTP → redirect', async ({ page }) => {
    await page.goto('/auth')

    // Type phone digits (auto-detects Russia for 9xx)
    const phoneInput = page.getByTestId('auth-phone-input')
    await phoneInput.click()
    await phoneInput.pressSequentially(TEST_PHONE_DIGITS, { delay: 50 })

    // Click send code
    const sendBtn = page.getByTestId('auth-send-code-btn')
    await expect(sendBtn).toBeEnabled()
    await sendBtn.click()

    // Wait for OTP step
    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })

    // Enter OTP — auto-submits when 6 digits filled
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)

    // New user → name step should appear
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
  })

  test('email OTP flow: switch to email → enter email → OTP → redirect', async ({ page }) => {
    await page.goto('/auth')

    // Switch to email mode
    await page.getByTestId('auth-mode-email').click()
    await expect(page.getByTestId('auth-email-input')).toBeVisible()

    // Type email
    await page.getByTestId('auth-email-input').fill(TEST_EMAIL)

    // Click send code
    await page.getByTestId('auth-send-code-btn').click()

    // Wait for OTP step
    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })

    // Enter OTP — auto-submits when 6 digits filled
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)

    // New user → name step
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
  })

  // TODO: unskip when NEXT_PUBLIC_PHONE_AUTH_ENABLED=true.
  // Replaced by the email-flow new-user test in auth-email-only.spec.ts.
  test.skip('new user: after OTP → enter name → redirect to masters', async ({ page }) => {
    await page.goto('/auth')

    // Quick phone auth
    const phoneInput = page.getByTestId('auth-phone-input')
    await phoneInput.click()
    await phoneInput.pressSequentially(TEST_PHONE_DIGITS, { delay: 50 })
    await page.getByTestId('auth-send-code-btn').click()

    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })
    // Auto-submits when 6 digits filled
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)

    // Name step
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('auth-name-input').fill('E2E Test User')
    await page.getByTestId('auth-name-submit-btn').click()

    // Should redirect away from /auth
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 10_000 })
  })

  test('already authenticated: opening /auth redirects away', async ({ page }) => {
    // Authenticate via API and set Zustand auth state in localStorage
    await loginAsClient(page, '+79990000004')

    // Navigate to /auth — should redirect away
    await page.goto('/auth')
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 10_000 })
  })
})
