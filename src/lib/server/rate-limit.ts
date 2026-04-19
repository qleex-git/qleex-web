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
 */

const memoryBuckets = new Map<string, { count: number; resetAt: number }>()
let loggedFallbackInProd = false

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
    return { allowed: true, remaining: -1 }
  }
}

function memoryCheck(opts: RateLimitOptions): RateLimitResult {
  const now = Date.now()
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
}
