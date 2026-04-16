import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { track } from '@/lib/analytics'

let loginPromise: Promise<boolean> | null = null

export function ensureTelegramLoggedIn(rawInitData: string): Promise<boolean> {
  if (loginPromise) return loginPromise
  loginPromise = (async () => {
    try {
      const res = await authApi.loginTelegram(rawInitData)
      const tokens = res.data.data!
      await createSession(tokens.refreshToken)
      useAuthStore.getState().setTokens(tokens.accessToken, tokens.refreshToken)
      if (!tokens.newUser) {
        const me = await authApi.whoami()
        useAuthStore.getState().setUser(me.data.data!)
      }
      track('auth_success', { mode: 'tma' })
      return true
    } catch {
      track('tma_auto_login_failed')
      return false
    } finally {
      loginPromise = null
    }
  })()
  return loginPromise
}

/** Reset for testing */
export function _resetLoginPromise() {
  loginPromise = null
}
