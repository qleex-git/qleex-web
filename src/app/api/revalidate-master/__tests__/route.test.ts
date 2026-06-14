import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

// revalidatePath is a server-only side effect; spy on it so tests assert the
// path passed without touching Next's cache internals.
const revalidatePath = vi.fn()
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => revalidatePath(p) }))

import { POST } from '../route'

function base64UrlEncode(s: string): string {
  return Buffer.from(s, 'utf-8').toString('base64')
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function buildShapeValidJwt(): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64UrlEncode(JSON.stringify({
    sub: 'test-user-id',
    exp: Math.floor(Date.now() / 1000) + 3600,
  }))
  return `${header}.${payload}.sig`
}

function makeReq(opts: {
  body?: unknown
  bearer?: string | null
  origin?: string | null
  host?: string
} = {}): NextRequest {
  const host = opts.host ?? 'qleex.com'
  const origin = opts.origin === null ? null : (opts.origin ?? `https://${host}`)
  const headers = new Headers({
    'host': host,
    'content-type': 'application/json',
    'x-real-ip': '203.0.113.1',
  })
  if (origin) headers.set('origin', origin)
  if (opts.bearer === undefined) {
    headers.set('authorization', `Bearer ${buildShapeValidJwt()}`)
  } else if (opts.bearer !== null) {
    headers.set('authorization', opts.bearer)
  }
  return new NextRequest(`https://${host}/api/revalidate-master`, {
    method: 'POST',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
}

describe('/api/revalidate-master POST', () => {
  beforeEach(() => {
    __resetMemoryBucketsForTests()
    revalidatePath.mockClear()
  })
  afterEach(() => vi.restoreAllMocks())

  it('revalidates /m/<slug> for an authenticated same-origin request', async () => {
    const res = await POST(makeReq({ body: { slug: 'kri' } }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ revalidated: true, slug: 'kri' })
    expect(revalidatePath).toHaveBeenCalledWith('/m/kri')
  })

  it('rejects cross-origin requests with 403', async () => {
    const res = await POST(makeReq({ body: { slug: 'kri' }, origin: 'https://evil.com' }))
    expect(res.status).toBe(403)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('rejects a missing bearer with 401', async () => {
    const res = await POST(makeReq({ body: { slug: 'kri' }, bearer: null }))
    expect(res.status).toBe(401)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('rejects an invalid slug with 400', async () => {
    for (const slug of ['../secret', 'UPPER', 'has space', '-leading', '']) {
      revalidatePath.mockClear()
      const res = await POST(makeReq({ body: { slug } }))
      expect(res.status).toBe(400)
      expect(revalidatePath).not.toHaveBeenCalled()
    }
  })

  it('rejects a non-object body with 400', async () => {
    const res = await POST(makeReq({ body: ['kri'] }))
    expect(res.status).toBe(400)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('rate-limits repeated calls from the same IP', async () => {
    let limited = false
    for (let i = 0; i < 40; i++) {
      const res = await POST(makeReq({ body: { slug: 'kri' } }))
      if (res.status === 429) { limited = true; break }
    }
    expect(limited).toBe(true)
  })
})
