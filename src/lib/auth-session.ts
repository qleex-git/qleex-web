import { getDeviceId } from './device-id'

/**
 * Auth Session helpers — manage refresh token in HttpOnly cookie via Next.js API routes.
 * Access token stays in-memory only (Zustand, no localStorage).
 */

/** Store refresh token in HttpOnly cookie. Call after successful auth. */
export async function createSession(refreshToken: string): Promise<void> {
  await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
}

/** Exchange RT cookie for a new access token. Returns null if no session.
 *  The rotated refresh token lives only in the HttpOnly cookie — the server
 *  deliberately omits it from the JSON body, so the client never holds it.
 */
export async function refreshSession(): Promise<{ accessToken: string } | null> {
  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: getDeviceId() }),
    })
    if (!res.ok) return null
    const data = await res.json()
    if (!data.accessToken) return null
    return { accessToken: data.accessToken }
  } catch {
    return null
  }
}

/** Clear RT cookie. Call on logout. */
export async function destroySession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    // Best-effort — cookie has Max-Age, will expire anyway
  }
}
