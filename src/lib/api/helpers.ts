import { api } from '../axios'
import { getDeviceId } from '../device-id'
import type { AccountContext } from '../account-context'

export { api, getDeviceId }
export type { AccountContext }

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function withRegContext(
  context?: AccountContext,
  config?: { headers?: Record<string, string> },
) {
  if (!context) return config
  return {
    ...config,
    headers: {
      ...(config?.headers ?? {}),
      'X-Registration-Context': context,
    },
  }
}

export const turnstileHeaders = (token?: string | null): Record<string, string> =>
  token ? { 'X-Turnstile-Token': token } : {}

/** Remove undefined/null/empty-string values for stable cache keys */
export function cleanParams(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  )
}
