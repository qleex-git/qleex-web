import 'server-only'
import { getRedis } from './redis'

/**
 * Shared rate limiter for BFF routes.
 *
 * Redis path (preferred, multi-instance safe):
 *   INCR a key keyed on (bucket, identifier), set an EXPIRE on first increment,
 *   reject when the count exceeds `max` within `windowMs`. Fixed-window, not
 *   sliding — good enough for anti-abuse and cheap to reason about.
 *
 * In-memory fallback (dev / Redis-less setups):
 *   Per-process Map with resetAt timestamps. Not multi-instance safe — in prod
 *   REDIS_URL MUST be set. `checkRateLimit` logs a warning the first time it
 *   hits the fallback in production so the misconfiguration surfaces.
 *
 * Redis errors fail-open (allow the request) with a logged warning: rate limiting
 * is defense-in-depth, not the only control, and blocking all users because Redis
 * blips is worse than letting a small burst through.
 *
 * However, a sustained Redis outage under high traffic would let an unbounded
 * attack through for as long as the outage lasts. The circuit breaker below
 * flips to fail-CLOSED (deny) once three Redis calls fail within a short
 * window: better to shed load than to let a DoS probe flood unrestricted.
 * The breaker auto-resets after `CIRCUIT_OPEN_MS` so a transient blip heals
 * without operator action.
 */

const memoryBuckets = new Map<string, { count: number; resetAt: number }>()
let loggedFallbackInProd = false

// Circuit breaker state for Redis failures. Module-scoped so a single process
// shares one view; multi-instance coordination would need Redis itself, which
// is the dependency we're guarding against.
const CIRCUIT_THRESHOLD = 3
const CIRCUIT_WINDOW_MS = 5_000
const CIRCUIT_OPEN_MS = 30_000
const recentErrors: number[] = []
let circuitOpenUntil = 0

export interface RateLimitOptions {
  /** Logical bucket name — keeps different routes from sharing counters (e.g. 'bff:session'). */
  bucket: string
  /** Identifier within the bucket (typically client IP). */
  identifier: string
  /** Window length in milliseconds. */
  windowMs: number
  /** Max requests allowed within the window. */
  max: number
}

export interface RateLimitResult {
  allowed: boolean
  /** Remaining requests in the current window, or -1 if unknown (fail-open). */
  remaining: number
}

export async function checkRateLimit(opts: RateLimitOptions): Promise<RateLimitResult> {
  const redis = getRedis()

  if (!redis) {
    if (process.env.NODE_ENV === 'production' && !loggedFallbackInProd) {
      console.warn('[rate-limit] REDIS_URL not set — falling back to in-memory (not multi-instance safe)')
      loggedFallbackInProd = true
    }
    return memoryCheck(opts)
  }

  // If the breaker is open, fail CLOSED: reject without touching Redis. This
  // prevents an outage from becoming a free-for-all while we wait for Redis
  // to come back online.
  const now = Date.now()
  if (now < circuitOpenUntil) {
    return { allowed: false, remaining: 0 }
  }

  const key = redisKey(opts)
  try {
    const count = await redis.incr(key)
    if (count === 1) {
      await redis.pexpire(key, opts.windowMs)
    }
    const remaining = Math.max(0, opts.max - count)
    return { allowed: count <= opts.max, remaining }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.warn(`[rate-limit] Redis error for ${opts.bucket}, failing open:`, msg)
    registerRedisError(now)
    return { allowed: true, remaining: -1 }
  }
}

function registerRedisError(now: number): void {
  // Drop stale entries outside the detection window. Wave 11a —
  // `recentErrors[0]` is `number | undefined` under
  // `noUncheckedIndexedAccess`; the `recentErrors.length > 0` guard
  // narrows it to definitely-defined.
  while (recentErrors.length > 0 && now - recentErrors[0]! > CIRCUIT_WINDOW_MS) {
    recentErrors.shift()
  }
  recentErrors.push(now)
  if (recentErrors.length >= CIRCUIT_THRESHOLD) {
    circuitOpenUntil = now + CIRCUIT_OPEN_MS
    recentErrors.length = 0
    console.warn(`[rate-limit] circuit OPEN for ${CIRCUIT_OPEN_MS}ms — Redis appears down, rate-limit is failing closed`)
  }
}

// How often to sweep expired entries from the in-memory fallback. The
// sweep cost is O(n) over the whole Map, so we amortise it — every 1000
// calls, drop entries whose window has closed. Without this, a DNS or
// IP-churn workload on a Redis-less deploy grows the Map unboundedly
// until the process restarts (re-audit N21).
const MEMORY_PRUNE_EVERY_N_CALLS = 1000
let memoryCallCounter = 0

function maybePruneMemoryBuckets(now: number): void {
  memoryCallCounter += 1
  if (memoryCallCounter < MEMORY_PRUNE_EVERY_N_CALLS) return
  memoryCallCounter = 0
  for (const [key, entry] of memoryBuckets) {
    if (entry.resetAt < now) memoryBuckets.delete(key)
  }
}

function memoryCheck(opts: RateLimitOptions): RateLimitResult {
  const now = Date.now()
  maybePruneMemoryBuckets(now)
  const key = `${opts.bucket}:${opts.identifier}`
  const entry = memoryBuckets.get(key)
  if (!entry || entry.resetAt < now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + opts.windowMs })
    return { allowed: true, remaining: opts.max - 1 }
  }
  if (entry.count >= opts.max) return { allowed: false, remaining: 0 }
  entry.count += 1
  return { allowed: true, remaining: opts.max - entry.count }
}

function redisKey(opts: RateLimitOptions): string {
  return `ratelimit:${opts.bucket}:${opts.identifier}`
}

/** Test-only reset. Do not call from app code. */
export function __resetMemoryBucketsForTests(): void {
  memoryBuckets.clear()
  loggedFallbackInProd = false
  recentErrors.length = 0
  circuitOpenUntil = 0
  memoryCallCounter = 0
}
