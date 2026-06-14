import { describe, it, expect, vi, beforeEach } from 'vitest'

const { incr, pexpire, redisRef } = vi.hoisted(() => {
  const incr = vi.fn()
  const pexpire = vi.fn()
  return {
    incr,
    pexpire,
    redisRef: { current: { incr, pexpire } as { incr: typeof incr; pexpire: typeof pexpire } | null },
  }
})
vi.mock('../redis', () => ({ getRedis: () => redisRef.current }))

const { recordDadataCall, DADATA_DAILY_CAP } = await import('../dadata-quota')

beforeEach(() => {
  incr.mockReset()
  pexpire.mockReset()
  redisRef.current = { incr, pexpire }
})

describe('recordDadataCall — daily quota', () => {
  it('not exhausted below the cap; sets expire on the first increment', async () => {
    incr.mockResolvedValueOnce(1).mockResolvedValueOnce(1) // global, then per-IP
    const r = await recordDadataCall('1.2.3.4')
    expect(r.exhausted).toBe(false)
    expect(r.count).toBe(1)
    expect(pexpire).toHaveBeenCalled() // expire set on the first incr
  })

  it('exhausted once the global count exceeds the cap', async () => {
    incr.mockResolvedValueOnce(DADATA_DAILY_CAP + 1).mockResolvedValueOnce(5)
    const r = await recordDadataCall('1.2.3.4')
    expect(r.exhausted).toBe(true)
  })

  it('fails open when Redis is unavailable (never blocks address entry)', async () => {
    redisRef.current = null
    expect(await recordDadataCall('1.2.3.4')).toEqual({ exhausted: false, count: 0 })
  })

  it('fails open on a Redis error', async () => {
    incr.mockRejectedValueOnce(new Error('redis down'))
    const r = await recordDadataCall('1.2.3.4')
    expect(r.exhausted).toBe(false)
  })

  it('increments a per-IP attribution key', async () => {
    incr.mockResolvedValue(2)
    await recordDadataCall('9.9.9.9')
    expect(incr).toHaveBeenCalledWith(expect.stringContaining('dadata:quota:ip:9.9.9.9:'))
  })
})
