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
    settlement_with_type?: string
    area_with_type?: string
    street?: string
    street_with_type?: string
    house?: string
    house_type?: string
    block?: string
    block_type?: string
    metro?: Array<{ name: string; line?: string; distance?: number }>
    qc_geo?: string          // DaData geocoding confidence: "0" exact, "1" near, "2" street, "3" city
  }
}

/** Minimum chars before we hit DaData — 1 so the list opens on the first letter. */
export const ADDRESS_MIN_CHARS = 1

export async function searchAddress(
  query: string,
  opts: {
    count?: number
    locations?: Array<{ city?: string; kladr_id?: string }>
    /** DaData granularity bounds — e.g. street→house keeps city/region noise out. */
    fromBound?: string
    toBound?: string
    /** Restrict results strictly to `locations` (no out-of-city fallback). */
    restrictValue?: boolean
    signal?: AbortSignal
  } = {},
): Promise<AddressSuggestion[]> {
  const { count = 7, locations, fromBound, toBound, restrictValue, signal } = opts
  if (!query || query.trim().length < ADDRESS_MIN_CHARS) return []
  try {
    const res = await fetch(DADATA_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        query,
        count,
        ...(locations ? { locations } : {}),
        ...(fromBound ? { from_bound: { value: fromBound } } : {}),
        ...(toBound ? { to_bound: { value: toBound } } : {}),
        ...(restrictValue ? { restrict_value: true } : {}),
      }),
      signal,
    })
    if (!res.ok) return []
    const data = await res.json()
    return (data.suggestions ?? []) as AddressSuggestion[]
  } catch {
    return []
  }
}

/** Abbreviations DaData ships without a trailing dot — add one for readability. */
const STREET_TYPE_PRETTY: Record<string, string> = {
  'ул': 'ул.', 'пер': 'пер.', 'пр-кт': 'просп.', 'пр-т': 'просп.', 'ш': 'ш.',
  'б-р': 'бул.', 'наб': 'наб.', 'пл': 'пл.', 'туп': 'туп.', 'мкр': 'мкр.',
  'проезд': 'проезд', 'аллея': 'аллея', 'тракт': 'тракт', 'линия': 'линия',
}

function prettyType(withType?: string): string | undefined {
  if (!withType) return undefined
  const m = withType.match(/^(\S+)\s+(.+)$/)
  if (!m) return withType
  const [, type, name] = m
  return `${STREET_TYPE_PRETTY[type!] ?? type} ${name}`
}

/**
 * The address WITHOUT the city — the city is chosen in a separate field, so the
 * dropdown and the stored value shouldn't repeat it. Built from DaData's
 * structured parts (street → house), pretty-printed with dots/commas; falls
 * back to stripping the city prefix off `value` for area-only results.
 */
export function formatShortAddress(s: AddressSuggestion, city?: string): string {
  const d = s.data ?? {}
  const street = prettyType(d.street_with_type)
  const settlement =
    d.settlement_with_type && d.settlement && d.settlement !== city ? d.settlement_with_type : undefined
  const house = d.house ? `${d.house_type ? `${d.house_type}.` : 'д.'} ${d.house}` : undefined
  const block = d.block ? `${d.block_type ? `${d.block_type}.` : 'к.'} ${d.block}` : undefined
  const head = street ?? settlement ?? prettyType(d.area_with_type)
  const parts = [head, house, block].filter(Boolean)
  if (parts.length) return parts.join(', ')
  // Area-only / unusual shapes: drop everything up to and including the city.
  if (city) {
    const stripped = s.value.replace(new RegExp(`^.*?${city}[,\\s]+`, 'i'), '').trim()
    if (stripped) return stripped
  }
  return s.value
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
