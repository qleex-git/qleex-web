import { test, expect } from '@playwright/test'
import { resetDatabase } from './fixtures/api'

const TEST_PHONE_DIGITS = '9990000003'
const TEST_EMAIL = 'test+e2e@qlee.local'
const OTP_CODE = '123456'

test.describe('Auth flow', () => {
  test.beforeEach(async () => {
    await resetDatabase()
  })

  test('auth page renders with phone input and mode tabs', async ({ page }) => {
    await page.goto('/auth')

    await expect(page.getByTestId('auth-mode-phone')).toBeVisible()
    await expect(page.getByTestId('auth-mode-email')).toBeVisible()
    await expect(page.getByTestId('auth-phone-input')).toBeVisible()
    await expect(page.getByTestId('auth-send-code-btn')).toBeVisible()
    await expect(page.getByTestId('auth-mode-telegram')).toBeVisible()
  })

  test('phone OTP flow: enter phone → receive code → enter OTP → redirect', async ({ page }) => {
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

    // Enter OTP
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    await page.getByTestId('auth-submit-btn').click()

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

    // Enter OTP
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    await page.getByTestId('auth-submit-btn').click()

    // New user → name step
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
  })

  test('new user: after OTP → enter name → redirect to masters', async ({ page }) => {
    await page.goto('/auth')

    // Quick phone auth
    const phoneInput = page.getByTestId('auth-phone-input')
    await phoneInput.click()
    await phoneInput.pressSequentially(TEST_PHONE_DIGITS, { delay: 50 })
    await page.getByTestId('auth-send-code-btn').click()

    await expect(page.getByTestId('auth-otp-input')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('auth-otp-input').fill(OTP_CODE)
    await page.getByTestId('auth-submit-btn').click()

    // Name step
    await expect(page.getByTestId('auth-name-input')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('auth-name-input').fill('E2E Test User')
    await page.getByTestId('auth-name-submit-btn').click()

    // Should redirect away from /auth
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 10_000 })
  })

  test('already authenticated: opening /auth redirects away', async ({ page }) => {
    // First authenticate via API
    await page.goto('/')
    const response = await fetch('http://localhost:8080/api/v1/auth/phone/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+79990000004' }),
    })
    expect(response.ok).toBe(true)

    const verifyRes = await fetch('http://localhost:8080/api/v1/auth/phone/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+79990000004', code: OTP_CODE, deviceId: 'e2e' }),
    })
    const verifyData = await verifyRes.json()
    const { accessToken, refreshToken } = verifyData.data

    // Set tokens in localStorage
    await page.evaluate(
      ({ at, rt }) => {
        localStorage.setItem('access_token', at)
        localStorage.setItem('refresh_token', rt)
        localStorage.setItem('qlee-device-id', 'e2e')
      },
      { at: accessToken, rt: refreshToken },
    )

    // Navigate to /auth — should redirect away
    await page.goto('/auth')
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 10_000 })
  })
})
