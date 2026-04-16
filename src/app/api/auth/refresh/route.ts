import { NextRequest, NextResponse } from 'next/server'

const IS_PROD = process.env.NODE_ENV === 'production'
const RT_COOKIE = 'qleex_rt'
const RT_MAX_AGE = 30 * 24 * 60 * 60
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

export async function POST(req: NextRequest) {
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

  const backendRes = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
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

  // Rotate RT cookie with new token
  const res = NextResponse.json({
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
  })
  res.cookies.set(RT_COOKIE, payload.refreshToken, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: RT_MAX_AGE,
  })
  return res
}
