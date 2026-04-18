import { NextRequest, NextResponse } from 'next/server'

const IS_PROD = process.env.NODE_ENV === 'production'
const RT_COOKIE = 'qleex_rt'
const RT_MAX_AGE = 30 * 24 * 60 * 60 // 30 days — matches backend RT TTL
const MAX_BODY_BYTES = 4 * 1024 // RTs are short; anything larger is abuse

// Basic per-IP rate limit to blunt session-fixation probing and CSRF sweeps.
// An in-memory Map is fine for a single Node instance; for multi-instance
// prod this should be backed by Redis (follow-up).
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 20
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

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  const host = req.headers.get('host')
  if (!origin || !host) return false
  try {
    const u = new URL(origin)
    return u.host === host
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!rateLimit(ip)) {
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
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: RT_MAX_AGE,
  })
  return res
}
