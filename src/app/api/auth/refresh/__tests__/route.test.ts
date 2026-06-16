import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

// Build a same-origin POST to /api/auth/refresh carrying the qleex_rt cookie.
function makeReq(opts: { cookie?: string | null; host?: string } = {}): NextRequest {
  const host = opts.host ?? 'master.qleex.com'
  const headers = new Headers({
    host,
    origin: `https://${host}`,
    'content-type': 'application/json',
    'x-real-ip': '203.0.113.7',
  })
  if (opts.cookie !== null) headers.set('cookie', opts.cookie ?? 'qleex_rt=current-rt')
  return new NextRequest(`https://${host}/api/auth/refresh`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ deviceId: 'device-A' }),
  })
}

function backendJson(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/auth/refresh POST — cookie lifecycle', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    __resetMemoryBucketsForTests()
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })
  afterEach(() => {
    fetchSpy.mockRestore()
    vi.unstubAllEnvs()
  })

  it('grace race (409 REFRESH_GRACE_RETRY) → 401 to client WITHOUT deleting the cookie', async () => {
    // The winning concurrent refresh already rotated the cookie; this loser must
    // NOT wipe it, so the client retry-once can use the fresh RT.
    fetchSpy.mockResolvedValue(
      backendJson(409, { success: false, error: 'race', errorCode: 'REFRESH_GRACE_RETRY' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(401) // client contract stays 401 (retry + interceptor)
    expect(res.cookies.get('qleex_rt')).toBeUndefined() // no Set-Cookie → cookie preserved
  })

  it('terminal 401 (invalid/expired RT) → 401 AND deletes the cookie', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(401, { success: false, error: 'invalid', errorCode: 'UNAUTHORIZED' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(401)
    expect(res.cookies.get('qleex_rt')?.value).toBe('') // delete marker
  })

  it('malformed 2xx (missing tokens) → 503 AND keeps the cookie (our bug, not a dead session)', async () => {
    fetchSpy.mockResolvedValue(backendJson(200, { success: true, data: {} }))
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined() // no Set-Cookie → cookie preserved
  })

  it('backend 500 (INTERNAL_ERROR) → 503 to client AND keeps the cookie (transient)', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(500, { success: false, error: 'boom', errorCode: 'INTERNAL_ERROR' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined()
  })

  it('backend unreachable (fetch throws) → 503 AND keeps the cookie (transient)', async () => {
    fetchSpy.mockRejectedValue(new Error('ECONNREFUSED'))
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined()
  })

  it('happy path → 200, rotates the cookie to the new RT', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(200)
    expect((await res.json()).accessToken).toBe('AT')
    expect(res.cookies.get('qleex_rt')?.value).toBe('RT2')
  })

  it('no cookie → 401 No session, never calls the backend', async () => {
    const res = await POST(makeReq({ cookie: null }))
    expect(res.status).toBe(401)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
