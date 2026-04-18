import { NextRequest, NextResponse } from 'next/server'
import { internalApiBase, sameOrigin } from '@/lib/server/bff-security'

const IS_PROD = process.env.NODE_ENV === 'production'
const RT_COOKIE = 'qleex_rt'
const RT_MAX_AGE = 30 * 24 * 60 * 60

// Blunt rate limit per IP: 30 requests / minute. Refresh is legitimate when the
// AT expires (≤96/day per tab), so 30/min is well above benign headroom.
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 30
const rateBuckets = new Map<string, { count: number; resetAt: number }>()

function rateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = rateBuckets.get(ip)
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return true
  }
  if (entry.count >= RATE_MAX) return false
  entry.count += 1
  return true
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!rateLimit(ip)) {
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
    errRes.cookies.delete({ name: RT_COOKIE, path: '/api/auth' })
    return errRes
  }

  const data = await backendRes.json()
  const payload = data?.data
  if (!payload?.accessToken || !payload?.refreshToken) {
    const errRes = NextResponse.json({ error: 'Invalid refresh response' }, { status: 502 })
    errRes.cookies.delete({ name: RT_COOKIE, path: '/api/auth' })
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
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: RT_MAX_AGE,
  })
  return res
}
