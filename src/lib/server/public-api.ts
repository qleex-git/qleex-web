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
  // `revalidate` is intentionally NOT forwarded to fetch — see below.
  const { timeout = DEFAULT_TIMEOUT } = options

  try {
    // internalApiBase() resolves to API_INTERNAL_URL (server-only) in prod;
    // falls back to NEXT_PUBLIC_API_URL only in dev. Keeps SSR fetches on a
    // server-side trust boundary — matches the BFF route handlers in
    // `bff-security.ts` (audit C3 / re-audit N18).
    //
    // IMPORTANT: do NOT pass an AbortSignal together with Next.js's Data Cache
    // (`next: { revalidate }`). The cache layer wraps the response body in a
    // TransformStream that is incompatible with an external signal and throws
    // `controller[kState].transformAlgorithm is not a function` at request
    // time — which 502s EVERY SSR-fetching page (homepage, /masters). We use
    // `cache: 'no-store'` (no cache layer → no TransformStream) and enforce the
    // timeout with Promise.race instead of a signal. The masters/cities lists
    // are cheap and benefit from being fresh per request.
    const res = await Promise.race([
      fetch(`${internalApiBase()}/api/v1/public${path}`, { cache: 'no-store' }),
      new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error(`publicFetch ${path} timed out after ${timeout}ms`)), timeout),
      ),
    ])

    if (res.status === 404) return null
    if (!res.ok) {
      console.error(`[ssr] publicFetch ${path} failed: ${res.status}`)
      return null
    }

    const json = await res.json()
    return (json.data as T) ?? null
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`[ssr] publicFetch ${path} error: ${msg}`)
    return null
  }
}
