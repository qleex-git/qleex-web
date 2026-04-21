import 'server-only'
import { internalApiBase } from './bff-security'

const DEFAULT_TIMEOUT = 5000

interface FetchOptions {
  revalidate?: number
  timeout?: number
}

/**
 * Server-only public API fetch helper.
 * - Base URL resolved once
 * - Timeout enforced (5s default)
 * - Error normalization: 404→null, 5xx→null+log, timeout→null+log
 * - Response shape: extracts .data from ApiResponse<T>
 * - Revalidation via Next.js cache (next: { revalidate })
 *
 * Never import this from client code — enforced by 'server-only' package.
 */
export async function publicFetch<T>(
  path: string,
  options: FetchOptions = {},
): Promise<T | null> {
  const { revalidate = 300, timeout = DEFAULT_TIMEOUT } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    // internalApiBase() resolves to API_INTERNAL_URL (server-only) in prod;
    // falls back to NEXT_PUBLIC_API_URL only in dev. Keeps SSR fetches on a
    // server-side trust boundary — matches the posture the BFF route handlers
    // adopted in `bff-security.ts` (audit C3 / re-audit N18).
    const res = await fetch(`${internalApiBase()}/api/v1/public${path}`, {
      signal: controller.signal,
      next: { revalidate },
    })
    clearTimeout(timer)

    if (res.status === 404) return null
    if (!res.ok) {
      console.error(`[ssr] publicFetch ${path} failed: ${res.status}`)
      return null
    }

    const json = await res.json()
    return (json.data as T) ?? null
  } catch (err) {
    clearTimeout(timer)
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`[ssr] publicFetch ${path} error: ${msg}`)
    return null
  }
}
