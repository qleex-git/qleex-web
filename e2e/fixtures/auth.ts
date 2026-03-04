import { type Page } from '@playwright/test'
import { authenticateByPhone, whoami } from './api'

interface AuthResult {
  accessToken: string
  refreshToken: string
  phone: string
}

/**
 * Set auth tokens + user info in browser localStorage so that
 * Zustand persist store (`qleex-auth`) rehydrates correctly.
 */
async function setAuthState(
  page: Page,
  accessToken: string,
  refreshToken: string,
) {
  const user = await whoami(accessToken)

  // Navigate to base URL just to establish the origin for localStorage.
  // Use 'domcontentloaded' — we only need the DOM context for evaluate(),
  // no need to wait for full React hydration + network requests.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    ({ at, rt, u }) => {
      // Raw keys used by axios interceptor
      localStorage.setItem('access_token', at)
      localStorage.setItem('refresh_token', rt)
      localStorage.setItem('qleex-device-id', 'e2e-test-device')

      // Zustand persist key — must match store's `name` option
      localStorage.setItem(
        'qleex-auth',
        JSON.stringify({
          state: { accessToken: at, refreshToken: rt, user: u },
          version: 0,
        }),
      )
    },
    { at: accessToken, rt: refreshToken, u: user },
  )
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
  await setAuthState(page, tokens.accessToken, tokens.refreshToken)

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
  const tokens = await authenticateByPhone(phone, 'MASTER')
  await setAuthState(page, tokens.accessToken, tokens.refreshToken)

  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    phone,
  }
}
