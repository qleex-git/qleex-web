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
const RATE_MAX = 30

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

  const backendRes = await fetch(`${internalApiBase()}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken, deviceId }),
  })

  if (!backendRes.ok) {
    // RT invalid/expired — clear cookie
    const errRes = NextResponse.json({ error: 'Refresh failed' }, { status: 401 })
    errRes.cookies.delete({ name: RT_COOKIE, path: '/api/auth', domain: rtCookieDomain(req) })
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
