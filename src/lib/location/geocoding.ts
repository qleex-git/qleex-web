import { useAuthStore } from '@/stores/auth'
import type { LatLng } from './types'

/**
 * Client-side wrappers around the server DaData proxy.
 *
 * Reverse geocoding is dedup'd by rounded coordinates so a drag gesture
 * over the map doesn't burn DaData quota on every pixel-level delta.
 * Sub-50m moves hit the in-memory cache from the previous call.
 */

const DADATA_ROUTE = '/api/dadata'

/**
 * The BFF requires a Bearer access token so only authenticated clients can
 * drive the proxy. Reading from the store keeps us aligned with axios's
 * interceptor, which is the single source of truth for the live AT.
 */
function authHeaders(): Record<string, string> {
  const token = useAuthStore.getState().accessToken
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export interface AddressSuggestion {
  value: string              // full display address
  unrestricted_value?: string
  data?: {
    geo_lat?: string
    geo_lon?: string
    city?: string
    settlement?: string
    street?: string
    house?: string
    metro?: Array<{ name: string; line?: string; distance?: number }>
    qc_geo?: string          // DaData geocoding confidence: "0" exact, "1" near, "2" street, "3" city
  }
}

export async function searchAddress(
  query: string,
  opts: { count?: number; locations?: Array<{ city?: string; kladr_id?: string }>; signal?: AbortSignal } = {},
): Promise<AddressSuggestion[]> {
  const { count = 7, locations, signal } = opts
  if (!query || query.trim().length < 3) return []
  try {
    const res = await fetch(DADATA_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ query, count, ...(locations ? { locations } : {}) }),
      signal,
    })
    if (!res.ok) return []
    const data = await res.json()
    return (data.suggestions ?? []) as AddressSuggestion[]
  } catch {
    return []
  }
}

// ─── Reverse geocode with in-memory dedup ──────────────────────────────

const REVERSE_DEDUP_KEY_DECIMALS = 4   // ~11m at Moscow lat — tight enough to
//                                        refresh on meaningful drags, loose
//                                        enough to coalesce shake-drags.
const REVERSE_CACHE_LIMIT = 32          // LRU ceiling

const reverseCache = new Map<string, AddressSuggestion | null>()

/**
 * Tracks currently-in-flight reverse requests so a new drag gesture can
 * cancel the previous one instead of racing two parallel roundtrips. Key
 * is shared with the cache so we can coalesce a cached hit vs. a stale
 * in-flight result.
 */
const reverseInflight = new Map<string, AbortController>()

/** `AbortController` error name we want to swallow silently. */
const ABORT_ERROR_NAME = 'AbortError'

function reverseKey(p: LatLng): string {
  return `${p.lat.toFixed(REVERSE_DEDUP_KEY_DECIMALS)}|${p.lng.toFixed(REVERSE_DEDUP_KEY_DECIMALS)}`
}

/**
 * Abort every in-flight reverse-geocode request. Exposed so pages that
 * unmount mid-drag (e.g. picker close) can free DaData quota immediately.
 */
export function abortPendingReverseGeocodes(): void {
  for (const [, controller] of reverseInflight) controller.abort()
  reverseInflight.clear()
}

export async function reverseGeocode(
  point: LatLng,
  opts: { signal?: AbortSignal } = {},
): Promise<AddressSuggestion | null> {
  const key = reverseKey(point)
  if (reverseCache.has(key)) return reverseCache.get(key) ?? null

  // Drag-and-release patterns fire reverseGeocode for intermediate pin
  // positions in rapid succession. Abort any older request on the same
  // rounded key so the newest gesture wins.
  reverseInflight.get(key)?.abort()

  const localController = new AbortController()
  reverseInflight.set(key, localController)
  const signal = opts.signal
    ? anySignal([opts.signal, localController.signal])
    : localController.signal

  try {
    const res = await fetch(`${DADATA_ROUTE}?op=reverse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ lat: point.lat, lon: point.lng, count: 1 }),
      signal,
    })
    if (!res.ok) {
      // Cache negative result briefly so a dragging user doesn't retry every frame.
      rememberReverse(key, null)
      return null
    }
    const data = await res.json()
    const first = (data.suggestions ?? [])[0] as AddressSuggestion | undefined
    rememberReverse(key, first ?? null)
    return first ?? null
  } catch (err: unknown) {
    if (isAbortError(err)) return null
    return null
  } finally {
    // Only clear the registry entry if we're still the owner — a newer
    // caller may have overwritten it while we were awaiting.
    if (reverseInflight.get(key) === localController) {
      reverseInflight.delete(key)
    }
  }
}

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'name' in err &&
    (err as { name?: unknown }).name === ABORT_ERROR_NAME
}

/**
 * Minimal `AbortSignal.any(...)` polyfill for environments that still run
 * Node 18 without the spec helper. Aborts as soon as any input does.
 */
function anySignal(signals: AbortSignal[]): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && 'any' in AbortSignal) {
    return (AbortSignal as typeof AbortSignal & {
      any: (sigs: AbortSignal[]) => AbortSignal
    }).any(signals)
  }
  const combined = new AbortController()
  for (const sig of signals) {
    if (sig.aborted) {
      combined.abort(sig.reason)
      break
    }
    sig.addEventListener('abort', () => combined.abort(sig.reason), { once: true })
  }
  return combined.signal
}

function rememberReverse(key: string, value: AddressSuggestion | null) {
  if (reverseCache.size >= REVERSE_CACHE_LIMIT) {
    const firstKey = reverseCache.keys().next().value
    if (firstKey) reverseCache.delete(firstKey)
  }
  reverseCache.set(key, value)
}

/**
 * Best-effort landmark text when reverse-geocode confidence is low.
 * Prefers nearest metro from DaData's `metro` array; falls back to city.
 */
export function landmarkFromSuggestion(s: AddressSuggestion | null): string | undefined {
  if (!s?.data) return undefined
  const metro = s.data.metro?.[0]
  if (metro?.name) {
    const km = metro.distance != null ? ` (${metro.distance.toFixed(1)} км)` : ''
    return `Рядом с метро ${metro.name}${km}`
  }
  return s.data.settlement || s.data.city
}

/** Is this reverse-geocode result trustworthy enough to autofill the address? */
export function isHighConfidence(s: AddressSuggestion | null): boolean {
  if (!s?.data) return false
  const qc = s.data.qc_geo
  // 0 = exact house match; 1 = near; everything else is fuzzy.
  return qc === '0' || qc === '1'
}
