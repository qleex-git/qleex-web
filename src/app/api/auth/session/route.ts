import { NextRequest, NextResponse } from 'next/server'
import { clearStaleRtCookies, persistDeviceCookie, resolveClientIp, rtCookieDomain, RT_COOKIE_PATH, sameOrigin } from '@/lib/server/bff-security'
import { checkRateLimit } from '@/lib/server/rate-limit'

const IS_PROD = process.env.NODE_ENV === 'production'
const RT_COOKIE = 'qleex_rt'
const RT_MAX_AGE = 30 * 24 * 60 * 60 // 30 days — matches backend RT TTL
const MAX_BODY_BYTES = 4 * 1024 // RTs are short; anything larger is abuse

// Per-IP rate limit to blunt session-fixation probing and CSRF sweeps. Redis-backed
// via @/lib/server/rate-limit so all Node instances share counters; falls back to
// in-memory only when REDIS_URL is absent (dev/test).
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 20

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const ip = resolveClientIp(req)
  const limit = await checkRateLimit({ bucket: 'bff:session', identifier: ip, windowMs: RATE_WINDOW_MS, max: RATE_MAX })
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const contentLength = Number(req.headers.get('content-length') ?? '0')
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
  }

  let body: { refreshToken?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken : ''
  // Shape check: backend RTs are base64url, 32+ bytes. Reject absurd values so we
  // do not store attacker-controlled garbage in the victim's cookie jar.
  if (!refreshToken || refreshToken.length < 20 || refreshToken.length > 512 || !/^[A-Za-z0-9_-]+$/.test(refreshToken)) {
    return NextResponse.json({ error: 'Invalid refreshToken' }, { status: 400 })
  }

  const res = NextResponse.json({ ok: true })
  res.cookies.set(RT_COOKIE, refreshToken, {
    httpOnly: true,
    secure: IS_PROD,
    // lax (not strict): the cookie must survive same-host top-level navigation.
    // CSRF is covered by the sameOrigin() check + per-IP rate limit above; this
    // route is POST-only so lax never sends it on a cross-site POST.
    sameSite: 'lax',
    // host-only (undefined domain) — the session must NOT bleed across the
    // master/admin/support/client subdomains. See bff-security.rtCookieDomain.
    domain: rtCookieDomain(),
    // ROOT path — the RT must be delivered on every same-origin cold refresh
    // (hard reload / PWA relaunch). See bff-security.RT_COOKIE_PATH.
    path: RT_COOKIE_PATH,
    maxAge: RT_MAX_AGE,
  })
  // Cutover: evict every stale/legacy `qleex_rt` scope (the old `/api/auth`-path
  // host-only cookie + the `.qleex.com`-shared variants) so none shadows the new
  // root-path one. MUST be the last cookie mutation — see clearStaleRtCookies.
  // Keep the device binding alive on Safari/iOS — see persistDeviceCookie. Goes
  // through `res.cookies.*`, so it MUST precede clearStaleRtCookies.
  persistDeviceCookie(res, req)
  clearStaleRtCookies(res, req)
  return res
}
