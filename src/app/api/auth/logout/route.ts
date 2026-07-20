import { NextRequest, NextResponse } from 'next/server'
import { clearStaleRtCookies, internalApiBase, legacyRtCookieDomain, resolveClientIp, rtCookieDomain, RT_COOKIE_PATH, sameOrigin } from '@/lib/server/bff-security'

const RT_COOKIE = 'qleex_rt'
// The backend call is a courtesy hop, not a gate: the cookie is cleared either
// way. Cap it low so a slow/down backend never leaves the user staring at a
// "signing out…" spinner.
const REVOKE_TIMEOUT_MS = 2_000

/**
 * Tell the backend to revoke the session before dropping the cookie.
 *
 * Logout used to be cookie-only: the refresh-token ROW survived for its full 30
 * days, so anyone holding a copy of the RT could keep minting access tokens
 * after the user signed out, and each login left another live row behind (one
 * device accumulated 5–6 entries a day in /me/sessions).
 *
 * Deliberately best-effort and non-blocking on failure — a user must always be
 * able to sign out locally even when the backend is unreachable. The RT dies
 * with the cookie in that case; only the server-side row lingers.
 */
async function revokeUpstream(refreshToken: string, ip: string): Promise<void> {
  try {
    await fetch(`${internalApiBase()}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(REVOKE_TIMEOUT_MS),
    })
  } catch {
    // Unreachable / timeout / non-2xx — never block the local sign-out.
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const refreshToken = req.cookies.get(RT_COOKIE)?.value
  if (refreshToken) await revokeUpstream(refreshToken, resolveClientIp(req))
  const res = NextResponse.json({ ok: true })
  // Delete the current host-only root-path cookie ...
  res.cookies.delete({ name: RT_COOKIE, path: RT_COOKIE_PATH, domain: rtCookieDomain() })
  // ... and every stale/legacy `qleex_rt` scope (old `/api/auth`-path host-only +
  // `.qleex.com`-shared variants), raw headers + last mutation — otherwise the
  // browser keeps one and the user stays logged in / it shadows the next login.
  clearStaleRtCookies(res, req)
  // ... and the legacy `.qleex.com`-shared device cookie (qleex_did), same
  // reason: a browser still holding it would shadow the host-only one. Raw
  // header (not res.cookies.delete) so it coexists with any host-only mutation.
  // The legacy did was written non-HttpOnly with Path=/ (see lib/device-id.ts).
  if (legacyRtCookieDomain(req)) {
    res.headers.append('set-cookie', 'qleex_did=; Path=/; Domain=.qleex.com; Max-Age=0')
  }
  return res
}
