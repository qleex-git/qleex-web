import { beforeEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

// A valid backend RT shape: base64url, ≥20 chars (see route's shape check).
const VALID_RT = 'MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY'

function makeReq(opts: { body?: unknown; host?: string; origin?: string } = {}): NextRequest {
  const host = opts.host ?? 'master.qleex.com'
  const headers = new Headers({
    host,
    origin: opts.origin ?? `https://${host}`,
    'content-type': 'application/json',
    'x-real-ip': '203.0.113.7',
  })
  return new NextRequest(`https://${host}/api/auth/session`, {
    method: 'POST',
    headers,
    body: JSON.stringify('body' in opts ? opts.body : { refreshToken: VALID_RT }),
  })
}

describe('/api/auth/session POST — refresh cookie scoped for cold-start delivery', () => {
  beforeEach(() => {
    __resetMemoryBucketsForTests()
  })

  it('valid RT → 200 and sets qleex_rt host-only at Path=/ (delivered on every cold refresh)', async () => {
    const res = await POST(makeReq())
    expect(res.status).toBe(200)
    const live = res.headers.getSetCookie().find((c) => c.startsWith(`qleex_rt=${VALID_RT}`))
    expect(live).toBeDefined()
    expect(live).toMatch(/;\s*Path=\/(;|\s|$)/i) // Path=/ …
    expect(live).not.toMatch(/Path=\/api\/auth/i) // … NOT the old endpoint scope
    expect(live).toMatch(/HttpOnly/i)
    expect(live).not.toMatch(/Domain=/i) // host-only — session isolation per surface
  })

  it('evicts the pre-cutover /api/auth host-only cookie so it cannot shadow the root one', async () => {
    const res = await POST(makeReq())
    const stale = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /Path=\/api\/auth/i.test(c) && !/Domain=/i.test(c),
    )
    expect(stale).toBeDefined()
    expect(stale).toMatch(/Max-Age=0/i)
  })

  it('rejects a malformed refreshToken (400)', async () => {
    const res = await POST(makeReq({ body: { refreshToken: 'short' } }))
    expect(res.status).toBe(400)
  })

  it('rejects a cross-origin request (403)', async () => {
    const res = await POST(makeReq({ origin: 'https://evil.example.com' }))
    expect(res.status).toBe(403)
  })
})
