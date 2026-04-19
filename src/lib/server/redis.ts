import 'server-only'
import Redis, { type RedisOptions } from 'ioredis'

/**
 * Lazy singleton Redis client for BFF server-only code.
 *
 * Returns `null` when REDIS_URL is not configured — callers (e.g. rateLimit) fall
 * back to an in-memory map so dev and test still work. In production REDIS_URL is
 * required; production code that needs Redis should treat `null` as "rate limit
 * bypassed" and log a warning rather than failing open silently.
 */

let client: Redis | null | undefined

function connect(): Redis | null {
  const url = process.env.REDIS_URL
  if (!url) return null

  const opts: RedisOptions = {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableOfflineQueue: false,
    connectTimeout: 2_000,
    commandTimeout: 1_500,
  }
  const c = new Redis(url, opts)

  c.on('error', (err) => {
    console.warn('[redis] connection error:', err.message)
  })

  return c
}

export function getRedis(): Redis | null {
  if (client !== undefined) return client
  client = connect()
  return client
}

/** Test-only reset. Do not call from app code. */
export function __resetRedisForTests(): void {
  client = undefined
}
