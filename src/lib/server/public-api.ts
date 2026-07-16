import 'server-only'
import { internalApiBase } from './bff-security'

const DEFAULT_TIMEOUT = 5000

interface FetchOptions {
  timeout?: number
}

/**
 * Server-only public API fetch helper.
 * - Base URL resolved once (server-side trust boundary, see internalApiBase)
 * - Timeout enforced (5s default)
 * - Error normalization: 404→null, 5xx→null+log, timeout→null+log
 * - Response shape: extracts .data from ApiResponse<T>
 * - Always `cache: 'no-store'` (dynamic per request) — see the timeout note below
 *
 * Never import this from client code — enforced by 'server-only' package.
 */
export async function publicFetch<T>(
  path: string,
  options: FetchOptions = {},
): Promise<T | null> {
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

/** Surfaced instead of the body when the master by-slug endpoint 301s to
 *  its canonical slug. Callers redirect to `/m/{_redirect}`. */
export type PublicFetchRedirect = { _redirect: string }

/**
 * Variant of `publicFetch` for the master by-slug endpoint, which follows a
 * canonical-slug redirect contract: a 301 surfaces the target slug (as
 * `{ _redirect }`) instead of a body. Keeps the SAME server-side trust
 * boundary (`internalApiBase`) and `Promise.race` timeout as `publicFetch`
 * — the `/m/[slug]` route must not hand-roll a `fetch` against the public
 * API URL with no timeout (audit HIGH).
 */
export async function publicFetchMasterBySlug<T>(
  slug: string,
  options: FetchOptions = {},
): Promise<T | PublicFetchRedirect | null> {
  const { timeout = DEFAULT_TIMEOUT } = options
  const path = `/masters/by-slug/${encodeURIComponent(slug)}`

  try {
    const res = await Promise.race([
      fetch(`${internalApiBase()}/api/v1/public${path}`, {
        cache: 'no-store',
        redirect: 'manual',
      }),
      new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error(`publicFetch ${path} timed out after ${timeout}ms`)), timeout),
      ),
    ])

    if (res.status === 301) {
      const location = res.headers.get('Location')
      const newSlug = location?.split('/').pop() ?? slug
      return { _redirect: newSlug }
    }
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
