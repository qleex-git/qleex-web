import { NextRequest, NextResponse } from 'next/server'
import { internalApiBase, resolveClientIp, rtCookieDomain, sameOrigin } from '@/lib/server/bff-security'
import { checkRateLimit } from '@/lib/server/rate-limit'

const IS_PROD = process.env.NODE_ENV === 'production'
const RT_COOKIE = 'qleex_rt'
const RT_MAX_AGE = 30 * 24 * 60 * 60

// Refresh is legitimate when the AT expires (≤96/day per tab), so 30/min is well
// above benign headroom. Redis-backed rate limit keeps counters consistent across
// Node instances; falls back to in-memory when REDIS_URL is absent.
const RATE_WINDOW_MS = 60_000
// Headroom raised 30→60/min: a data-dense page (e.g. the master dashboard fans
// out 5 authed queries on F5) plus a couple of rapid reloads can legitimately
// drive >30 refresh-adjacent hits/min from one client. Single-flight keeps the
// steady state near 1/load, but bursty navigation was clipping the old ceiling →
// a 429 here surfaced to the user as a logout. 60/min stays well below abuse.
const RATE_MAX = 60

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const ip = resolveClientIp(req)
  const limit = await checkRateLimit({ bucket: 'bff:refresh', identifier: ip, windowMs: RATE_WINDOW_MS, max: RATE_MAX })
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const refreshToken = req.cookies.get(RT_COOKIE)?.value
  if (!refreshToken) {
    return NextResponse.json({ error: 'No session' }, { status: 401 })
  }

  let deviceId: string | undefined
  try {
    const body = await req.json()
    deviceId = typeof body.deviceId === 'string' ? body.deviceId : undefined
  } catch {
    // No body is fine — deviceId is optional
  }

  // Forward the real client IP + User-Agent so the backend records accurate session
  // metadata. Without this, the BFF→backend hop is all the backend sees → every
  // refresh-created session row shows the Docker-internal IP (172.18.0.0/24) and a generic
  // "Браузер" device. The backend trusts this container's IP as a proxy and reads
  // X-Forwarded-For (right-to-left, first non-trusted entry) → the real client IP.
  // Strip CR/LF + length-cap before forwarding — the UA is attacker-controlled and lands in
  // session storage; never forward a raw header that could carry injection or unbounded length.
  const clientUa = req.headers.get('user-agent')?.replace(/[\r\n]/g, '').slice(0, 512)
  const backendRes = await fetch(`${internalApiBase()}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': ip,
      ...(clientUa ? { 'User-Agent': clientUa } : {}),
    },
    body: JSON.stringify({ refreshToken, deviceId }),
  })

  if (!backendRes.ok) {
    // Tell a benign rotation race apart from a dead session. The backend's
    // reuse-leeway grace (a just-rotated RT replayed by the SAME device within
    // the window) returns 409 + errorCode REFRESH_GRACE_RETRY — NOT a terminal
    // failure. In that case the cookie has ALREADY been rotated to a fresh RT by
    // the winning request; deleting it here would destroy that valid cookie and
    // the client's retry-once (auth-session.ts doRefreshFetch) would have nothing
    // to send → spurious logout. So on a grace race we KEEP the cookie and let the
    // client retry; only genuinely terminal failures (expired / device-mismatch /
    // family-revoked → 401) clear it.
    let backendErrorCode: string | undefined
    try {
      backendErrorCode = (await backendRes.clone().json())?.errorCode
    } catch {
      // Non-JSON / empty body → treat as terminal (clear the cookie below).
    }
    const isGraceRetry =
      backendRes.status === 409 && backendErrorCode === 'REFRESH_GRACE_RETRY'

    // Always 401 to the CLIENT (its retry + axios interceptor key on 401); the
    // 409 is an internal backend↔BFF signal only.
    const errRes = NextResponse.json({ error: 'Refresh failed' }, { status: 401 })
    if (!isGraceRetry) {
      errRes.cookies.delete({ name: RT_COOKIE, path: '/api/auth', domain: rtCookieDomain(req) })
    }
    return errRes
  }

  const data = await backendRes.json()
  const payload = data?.data
  if (!payload?.accessToken || !payload?.refreshToken) {
    const errRes = NextResponse.json({ error: 'Invalid refresh response' }, { status: 502 })
    errRes.cookies.delete({ name: RT_COOKIE, path: '/api/auth', domain: rtCookieDomain(req) })
    return errRes
  }

  // Rotate RT cookie with new token. RT is deliberately omitted from the JSON
  // body: the client only needs AT in JS, the RT lives solely in the HttpOnly
  // cookie. Echoing it in the response body needlessly widens the exposure.
  const res = NextResponse.json({
    accessToken: payload.accessToken,
  })
  res.cookies.set(RT_COOKIE, payload.refreshToken, {
    httpOnly: true,
    secure: IS_PROD,
    // lax + shared .qleex.com domain — see session/route.ts. Must match the
    // attributes used at set time so the rotated cookie REPLACES the old one
    // rather than creating a second host-only cookie alongside it.
    sameSite: 'lax',
    domain: rtCookieDomain(req),
    path: '/api/auth',
    maxAge: RT_MAX_AGE,
  })
  return res
}
