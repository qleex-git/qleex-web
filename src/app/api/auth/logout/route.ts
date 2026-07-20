import { NextRequest, NextResponse } from 'next/server'
import { clearStaleRtCookies, internalApiBase, legacyRtCookieDomain, resolveClientIp, rtCookieDomain, RT_COOKIE_PATH, sameOrigin } from '@/lib/server/bff-security'
import { checkRateLimit } from '@/lib/server/rate-limit'

const RT_COOKIE = 'qleex_rt'
// This route makes an upstream call, so an unauthenticated same-origin POST is a
// request amplifier. Matched to the refresh route's ceiling: high enough that no
// real user (or a burst of tabs signing out together) is ever refused.
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 60
// The backend call is a courtesy hop, not a gate — see revokeUpstream.
const REVOKE_TIMEOUT_MS = 2_000
// Same shape check /api/auth/session applies before storing one: backend RTs are
// base64url, 32+ bytes. A cookie that cannot be a token never earns an upstream
// call.
const RT_SHAPE = /^[A-Za-z0-9_-]{20,512}$/

/**
 * Tell the backend to revoke the session.
 *
 * Logout used to be cookie-only: the refresh-token ROW survived for its full 30
 * days, so anyone holding a copy of the RT could keep minting access tokens
 * after the user signed out, and each login left another live row behind (one
 * device accumulated 5–6 entries a day in /me/sessions).
 *
 * FIRE-AND-FORGET on purpose. Awaiting it would put up to REVOKE_TIMEOUT_MS
 * between the request and the `Set-Cookie` clears — and callers do not await the
 * sign-out (`useAuthStore.logout` fires it and navigates), so a user who closes
 * the tab or triggers a page load inside that window would have their local
 * state wiped while the RT COOKIE SURVIVED, silently bootstrapping back into the
 * session they thought they ended. Clearing cookies must not depend on the
 * backend being up.
 */
function revokeUpstream(refreshToken: string, ip: string): void {
  void fetch(`${internalApiBase()}/api/v1/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({ refreshToken }),
    signal: AbortSignal.timeout(REVOKE_TIMEOUT_MS),
  }).catch(() => {
    // Unreachable / timeout — never let it surface. The RT dies with the cookie
    // either way; only the server-side row lingers until it expires.
  })
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const refreshToken = req.cookies.get(RT_COOKIE)?.value
  if (refreshToken && RT_SHAPE.test(refreshToken)) {
    const ip = resolveClientIp(req)
    const limit = await checkRateLimit({ bucket: 'bff:logout', identifier: ip, windowMs: RATE_WINDOW_MS, max: RATE_MAX })
    if (limit.allowed) {
      revokeUpstream(refreshToken, ip)
    } else {
      // Never blocks the sign-out below — a limiter must not be able to trap
      // someone inside a session. But a skipped revoke leaves a live row behind,
      // and checkRateLimit also fails CLOSED while its Redis breaker is open, so
      // an outage would silently disable server-side revocation. Say so loudly.
      console.warn(JSON.stringify({ evt: 'bff_logout_revoke_skipped', reason: 'rate_limited_or_breaker_open' }))
    }
  }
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
