import { NextRequest, NextResponse } from 'next/server'
import { clearStaleRtCookies, persistDeviceCookie, internalApiBase, resolveClientIp, rtCookieDomain, RT_COOKIE_PATH, sameOrigin } from '@/lib/server/bff-security'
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
    // `no_cookie` is NOT the same failure class as "backend rejected the RT":
    // the durable cookie simply wasn't presented (expired after 30d, cleared,
    // or a delivery race). The client keys its terminate-vs-retry decision on
    // this `reason` — see doRefreshFetch in auth-session.ts.
    return NextResponse.json({ error: 'No session', reason: 'no_cookie' }, { status: 401 })
  }

  let deviceId: string | undefined
  try {
    const body = await req.json()
    // deviceId is attacker-controlled and lands in backend session storage —
    // strip CR/LF + length-cap before forwarding, same as the UA/surface headers.
    deviceId = typeof body.deviceId === 'string'
      ? body.deviceId.replace(/[\r\n]/g, '').slice(0, 128)
      : undefined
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
  // Forward the originating surface host so the backend can (a) reject a refresh
  // whose RT was minted for a DIFFERENT surface and (b) re-issue bound to this
  // surface. The BFF→backend Host header is the internal API host, so the real
  // surface must travel in an explicit header. Strip CR/LF (header injection).
  const surfaceHost = (req.headers.get('host') ?? '').replace(/[\r\n]/g, '').slice(0, 255)
  let backendRes: Response
  try {
    backendRes = await fetch(`${internalApiBase()}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': ip,
        ...(clientUa ? { 'User-Agent': clientUa } : {}),
        ...(surfaceHost ? { 'X-Qleex-Surface': surfaceHost } : {}),
      },
      body: JSON.stringify({ refreshToken, deviceId }),
    })
  } catch {
    // Backend unreachable (cold start, restart, network) — TRANSIENT, NOT a dead
    // session. KEEP the cookie so the client can retry; never log the user out.
    return NextResponse.json({ error: 'Upstream unavailable', reason: 'upstream_unreachable' }, { status: 503 })
  }

  if (!backendRes.ok) {
    // Three classes, from the verified backend contract (RefreshTokenService +
    // GlobalExceptionHandler). The cookie is deleted ONLY for a terminal RT death:
    //  - 409 REFRESH_GRACE_RETRY: benign same-device rotation race. The cookie has
    //    ALREADY been rotated to a fresh RT by the winning request; KEEP it and let
    //    the client retry-once. Surface as 401 (the client keys its retry on 401;
    //    the 409 is an internal backend↔BFF signal only).
    //  - 5xx (500 INTERNAL_ERROR): backend is up but erroring — RT still valid →
    //    TRANSIENT. Return 503 + KEEP the cookie so the client backs off and retries.
    //    Deleting it here (the old behaviour) was the reload-logout bug.
    //  - everything else (401 UNAUTHORIZED — expired / reuse / device-mismatch /
    //    blocked — or any other terminal status): RT is dead → 401 + DELETE cookie.
    let backendErrorCode: string | undefined
    try {
      backendErrorCode = (await backendRes.clone().json())?.errorCode
    } catch {
      // Non-JSON / empty body — fall through to status-based classification.
    }

    if (backendRes.status === 409 && backendErrorCode === 'REFRESH_GRACE_RETRY') {
      // Benign same-device rotation race — cookie already rotated, KEEP it. The
      // client retries; `grace_retry` must NEVER be classified as definitive.
      return NextResponse.json({ error: 'Refresh failed', reason: 'grace_retry' }, { status: 401 })
    }

    if (backendRes.status === 409 && backendErrorCode === 'REFRESH_SURFACE_MISMATCH') {
      // The RT belongs to a DIFFERENT surface and is still valid there. The backend
      // deliberately does not delete it; we must not delete the cookie either — it may
      // be the legacy `.qleex.com`-shared scope, so wiping it here logged the user out
      // of EVERY surface at once (prod audit: 16 events / 4 users / 3 days, up to 5×
      // a day for one user — the 2026-07 reload-logout root cause).
      //
      // Still 401: the user genuinely has no session ON THIS surface and should see the
      // login form. The distinct `reason` lets the client clear local state WITHOUT
      // calling the logout route (which would delete the shared cookie anyway).
      return NextResponse.json(
        { error: 'Refresh failed', reason: 'surface_mismatch' },
        { status: 401 },
      )
    }

    if (backendRes.status >= 500) {
      return NextResponse.json({ error: 'Upstream error', reason: 'upstream_error' }, { status: 503 })
    }

    if (backendRes.status === 409) {
      // Any other 409 (e.g. CONCURRENT_MODIFICATION from a lost rotation race) is a
      // conflict, never proof of a dead RT. Treat as transient — never delete.
      return NextResponse.json({ error: 'Refresh conflict', reason: 'conflict' }, { status: 503 })
    }

    // The ONLY branch that deletes the durable cookie = the ONLY provable logout.
    // Emit a structured, token-free server breadcrumb so a recurring reload-logout
    // is self-explaining in prod logs (which surface, what backend errorCode).
    console.warn(JSON.stringify({
      evt: 'bff_refresh_rt_rejected',
      status: backendRes.status,
      errorCode: backendErrorCode ?? null,
      surface: surfaceHost || null,
    }))
    const errRes = NextResponse.json({ error: 'Refresh failed', reason: 'rt_rejected' }, { status: 401 })
    errRes.cookies.delete({ name: RT_COOKIE, path: RT_COOKIE_PATH, domain: rtCookieDomain() })
    // Also expire every stale/legacy scope so a rejected session leaves no debris.
    clearStaleRtCookies(errRes, req)
    return errRes
  }

  const data = await backendRes.json()
  const payload = data?.data
  if (!payload?.accessToken || !payload?.refreshToken) {
    // 200 from the backend but a malformed body = OUR bug, not a dead session.
    // TRANSIENT — KEEP the cookie, don't log the user out over a backend defect.
    return NextResponse.json({ error: 'Invalid refresh response', reason: 'malformed' }, { status: 503 })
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
    // lax + host-only + root path — see session/route.ts. Must match the
    // attributes used at set time so the rotated cookie REPLACES the old one
    // rather than creating a second cookie alongside it.
    sameSite: 'lax',
    domain: rtCookieDomain(),
    path: RT_COOKIE_PATH,
    maxAge: RT_MAX_AGE,
  })
  // Cutover: evict every stale/legacy `qleex_rt` scope (old `/api/auth`-path
  // host-only + `.qleex.com`-shared variants) so none shadows the rotated
  // root-path cookie (otherwise the browser's one-time-use RT rotation could pick
  // a stale one → reuse-detection). Raw headers, last mutation — see
  // clearStaleRtCookies.
  // Keep the device binding alive on Safari/iOS — see persistDeviceCookie. Goes
  // through `res.cookies.*`, so it MUST precede clearStaleRtCookies.
  persistDeviceCookie(res, req)
  clearStaleRtCookies(res, req)
  return res
}
