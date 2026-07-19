import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'

function makeReq(opts: { host?: string; origin?: string } = {}): NextRequest {
  const host = opts.host ?? 'master.qleex.com'
  return new NextRequest(`https://${host}/api/auth/logout`, {
    method: 'POST',
    headers: new Headers({
      host,
      origin: opts.origin ?? `https://${host}`,
      'content-type': 'application/json',
    }),
  })
}

describe('/api/auth/logout POST — clears every RT scope', () => {
  it('deletes the current root-path host-only cookie', async () => {
    const res = await POST(makeReq())
    expect(res.status).toBe(200)
    const del = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /;\s*Path=\/(;|\s|$)/i.test(c) && !/Domain=/i.test(c),
    )
    expect(del).toBeDefined()
    expect(del).toMatch(/Max-Age=0|Expires=/i)
  })

  it('evicts the stale /api/auth host-only cookie', async () => {
    const res = await POST(makeReq())
    const stale = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /Path=\/api\/auth/i.test(c) && !/Domain=/i.test(c),
    )
    expect(stale).toBeDefined()
  })

  it('evicts the legacy .qleex.com-shared cookie off the qleex.com family', async () => {
    const res = await POST(makeReq({ host: 'master.qleex.com' }))
    const legacy = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /Domain=\.qleex\.com/i.test(c),
    )
    expect(legacy).toBeDefined()
  })

  it('rejects a cross-origin request (403)', async () => {
    const res = await POST(makeReq({ origin: 'https://evil.example.com' }))
    expect(res.status).toBe(403)
  })
})
