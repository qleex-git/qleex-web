import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

function base64UrlEncode(s: string): string {
  return Buffer.from(s, 'utf-8').toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}
function jwt(): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64UrlEncode(JSON.stringify({ sub: 'u', exp: Math.floor(Date.now() / 1000) + 3600 }))
  return `${header}.${payload}.sig`
}

function makeReq(opts: { body?: unknown; bearer?: string | null; origin?: string | null; host?: string } = {}): NextRequest {
  const host = opts.host ?? 'qleex.com'
  const headers = new Headers({ host, 'content-type': 'application/json', 'x-real-ip': '203.0.113.7' })
  const origin = opts.origin === null ? null : (opts.origin ?? `https://${host}`)
  if (origin) headers.set('origin', origin)
  if (opts.bearer === undefined) headers.set('authorization', `Bearer ${jwt()}`)
  else if (opts.bearer !== null) headers.set('authorization', opts.bearer)
  return new NextRequest(`https://${host}/api/overpass`, {
    method: 'POST',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
}

const OVERPASS_OK = {
  elements: [
    { type: 'node', lat: 55.7601, lon: 37.6201, tags: { entrance: 'yes', ref: '1' } },
    { type: 'node', lat: 55.7602, lon: 37.6202, tags: { entrance: 'staircase' } }, // no ref
  ],
}

describe('/api/overpass POST — entrance proxy (best-effort)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    __resetMemoryBucketsForTests()
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })
  afterEach(() => vi.restoreAllMocks())

  it('rejects cross-origin with 403', async () => {
    const res = await POST(makeReq({ origin: 'https://evil.com', body: { lat: 55.76, lng: 37.62 } }))
    expect(res.status).toBe(403)
  })

  it('degrades to [] without a bearer (no challenge)', async () => {
    const res = await POST(makeReq({ bearer: null, body: { lat: 55.76, lng: 37.62 } }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ entrances: [] })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('returns [] for invalid coordinates without calling Overpass', async () => {
    const res = await POST(makeReq({ body: { lat: 999, lng: 37.62 } }))
    expect(await res.json()).toEqual({ entrances: [] })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('normalizes Overpass nodes (lon→lng, ref kept) and caches the result', async () => {
    fetchSpy.mockResolvedValue(new Response(JSON.stringify(OVERPASS_OK), { status: 200 }))
    const res1 = await POST(makeReq({ body: { lat: 55.7600, lng: 37.6200 } }))
    expect(res1.headers.get('X-Overpass-Cache')).toBe('miss')
    expect(await res1.json()).toEqual({
      entrances: [
        { lat: 55.7601, lng: 37.6201, ref: '1' },
        { lat: 55.7602, lng: 37.6202, ref: undefined },
      ],
    })
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    // Same rounded point → served from cache, no second Overpass call.
    const res2 = await POST(makeReq({ body: { lat: 55.76001, lng: 37.62002 } }))
    expect(res2.headers.get('X-Overpass-Cache')).toBe('hit')
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('fails open to [] when every Overpass mirror errors (and does not cache)', async () => {
    fetchSpy.mockRejectedValue(new Error('network down'))
    const res = await POST(makeReq({ body: { lat: 12.3456, lng: 65.4321 } }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ entrances: [] })
    expect(res.headers.get('X-Overpass-Cache')).toBeNull()
  })
})
