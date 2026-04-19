import { afterEach, describe, expect, it } from 'vitest'
import { __resetMemoryBucketsForTests, checkRateLimit } from '../rate-limit'

describe('rate-limit (in-memory fallback)', () => {
  afterEach(() => {
    __resetMemoryBucketsForTests()
  })

  it('allows requests up to max within the window', async () => {
    const opts = { bucket: 'test:a', identifier: '1.1.1.1', windowMs: 60_000, max: 3 }
    const r1 = await checkRateLimit(opts)
    const r2 = await checkRateLimit(opts)
    const r3 = await checkRateLimit(opts)
    expect(r1.allowed).toBe(true)
    expect(r2.allowed).toBe(true)
    expect(r3.allowed).toBe(true)
    expect(r3.remaining).toBe(0)
  })

  it('rejects the (max+1)th request', async () => {
    const opts = { bucket: 'test:b', identifier: '1.1.1.1', windowMs: 60_000, max: 2 }
    await checkRateLimit(opts)
    await checkRateLimit(opts)
    const blocked = await checkRateLimit(opts)
    expect(blocked.allowed).toBe(false)
    expect(blocked.remaining).toBe(0)
  })

  it('isolates counters across buckets', async () => {
    const ip = '2.2.2.2'
    const a = { bucket: 'test:c1', identifier: ip, windowMs: 60_000, max: 1 }
    const b = { bucket: 'test:c2', identifier: ip, windowMs: 60_000, max: 1 }
    const r1 = await checkRateLimit(a)
    const r2 = await checkRateLimit(b)
    expect(r1.allowed).toBe(true)
    expect(r2.allowed).toBe(true)
  })

  it('isolates counters across identifiers within the same bucket', async () => {
    const r1 = await checkRateLimit({ bucket: 'test:d', identifier: '3.3.3.3', windowMs: 60_000, max: 1 })
    const r2 = await checkRateLimit({ bucket: 'test:d', identifier: '4.4.4.4', windowMs: 60_000, max: 1 })
    expect(r1.allowed).toBe(true)
    expect(r2.allowed).toBe(true)
  })
})
