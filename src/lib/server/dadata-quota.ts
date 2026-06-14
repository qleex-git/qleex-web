import { getRedis } from './redis'

/**
 * DaData free tier is 10 000 requests/day shared across ALL suggest + geolocate
 * calls — and it fails SILENTLY (empty results) when exhausted, which would break
 * address entry app-wide. This counts daily usage in Redis so we can (a) degrade
 * deterministically before the hard cap and (b) alert. Buffer below 10k.
 */
const DAILY_CAP = 9500
const TTL_MS = 26 * 60 * 60 * 1000 // ~26h — survives the day boundary

/** UTC day bucket. DaData resets at MSK midnight; the buffer absorbs the offset. */
function dayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

// Per-instance one-shot warn flags (Loki aggregates across instances).
let warnedDay = ''
let warned70 = false
let warned90 = false
function maybeWarn(count: number): void {
  const day = dayKey()
  if (day !== warnedDay) { warnedDay = day; warned70 = false; warned90 = false }
  if (count > DAILY_CAP) {
    console.warn(JSON.stringify({ event: 'dadata.quota', level: 'exhausted', count, cap: DAILY_CAP }))
  } else if (count > DAILY_CAP * 0.9 && !warned90) {
    warned90 = true
    console.warn(JSON.stringify({ event: 'dadata.quota', level: '90', count, cap: DAILY_CAP }))
  } else if (count > DAILY_CAP * 0.7 && !warned70) {
    warned70 = true
    console.warn(JSON.stringify({ event: 'dadata.quota', level: '70', count, cap: DAILY_CAP }))
  }
}

/**
 * Increment the daily DaData call counter (global cap + per-IP attribution) and
 * report whether the free-tier cap is exhausted. Fail-open on missing/erroring
 * Redis — the quota mechanism must never be the thing that blocks address entry.
 */
export async function recordDadataCall(ipKey?: string): Promise<{ exhausted: boolean; count: number }> {
  const redis = getRedis()
  if (!redis) return { exhausted: false, count: 0 }
  const day = dayKey()
  try {
    const count = await redis.incr(`dadata:quota:${day}`)
    if (count === 1) await redis.pexpire(`dadata:quota:${day}`, TTL_MS)
    if (ipKey) {
      const k = `dadata:quota:ip:${ipKey}:${day}`
      const c = await redis.incr(k)
      if (c === 1) await redis.pexpire(k, TTL_MS)
    }
    maybeWarn(count)
    return { exhausted: count > DAILY_CAP, count }
  } catch {
    return { exhausted: false, count: 0 }
  }
}

export const DADATA_DAILY_CAP = DAILY_CAP
