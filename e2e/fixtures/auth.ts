import { type Page } from '@playwright/test'
import { authenticateByPhone } from './api'

interface AuthResult {
  accessToken: string
  refreshToken: string
  phone: string
}

/**
 * Authenticate as CLIENT via API and set tokens in browser localStorage.
 * Uses test phone pattern (+79990000xx) with fixed OTP code "123456".
 */
export async function loginAsClient(
  page: Page,
  phone = '+79990000002',
): Promise<AuthResult> {
  const tokens = await authenticateByPhone(phone)

  // Navigate to base URL first so localStorage is on the correct origin
  await page.goto('/')
  await page.evaluate(
    ({ accessToken, refreshToken }) => {
      localStorage.setItem('access_token', accessToken)
      localStorage.setItem('refresh_token', refreshToken)
      localStorage.setItem('qlee-device-id', 'e2e-test-device')
    },
    { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken },
  )

  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    phone,
  }
}

/**
 * Authenticate as MASTER via API and set tokens in browser localStorage.
 * Master profile is expected to be already created (via seed).
 */
export async function loginAsMaster(
  page: Page,
  phone = '+79990000001',
): Promise<AuthResult> {
  const tokens = await authenticateByPhone(phone)

  await page.goto('/')
  await page.evaluate(
    ({ accessToken, refreshToken }) => {
      localStorage.setItem('access_token', accessToken)
      localStorage.setItem('refresh_token', refreshToken)
      localStorage.setItem('qlee-device-id', 'e2e-test-device')
    },
    { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken },
  )

  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    phone,
  }
}
