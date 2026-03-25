import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock server-only to no-op (vitest runs in Node, not Next.js server context)
vi.mock('server-only', () => ({}))

const { publicFetch } = await import('../public-api')

describe('publicFetch', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('returns data on success', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true, data: { id: '1', name: 'Test' } }),
    })

    const result = await publicFetch<{ id: string; name: string }>('/masters/1')
    expect(result).toEqual({ id: '1', name: 'Test' })
  })

  it('returns null on 404', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 })

    const result = await publicFetch('/masters/nonexistent')
    expect(result).toBeNull()
  })

  it('returns null and logs on 500', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 })

    const result = await publicFetch('/masters/broken')
    expect(result).toBeNull()
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('failed: 500'))
  })

  it('returns null and logs on network error', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'))

    const result = await publicFetch('/masters/1')
    expect(result).toBeNull()
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('ECONNREFUSED'))
  })

  it('returns null when response has no data field', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true }),
    })

    const result = await publicFetch('/masters/1')
    expect(result).toBeNull()
  })
})
