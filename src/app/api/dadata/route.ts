import { NextRequest, NextResponse } from 'next/server'
import { resolveClientIp, sameOrigin } from '@/lib/server/bff-security'
import { extractBearerToken, validateJwtShape } from '@/lib/server/jwt-shape'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { recordDadataCall } from '@/lib/server/dadata-quota'

/**
 * DaData proxy. Two operations:
 * - default (POST /api/dadata) — forward address suggest
 * - reverse (POST /api/dadata?op=reverse) — reverse geocode by lat/lon
 *
 * Both operations: per-IP rate limit, body validation, strict param allowlist.
 * Token never leaves the server.
 */

const SUGGEST_URL = 'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address'
const GEOLOCATE_URL = 'https://suggestions.dadata.ru/suggestions/api/4_1/rs/geolocate/address'

const MAX_QUERY_LENGTH = 200
const MAX_COUNT = 10

/** Allowed DaData API params for suggest beyond query/count (whitelist). */
const ALLOWED_SUGGEST_PARAMS = new Set([
  'from_bound', 'to_bound', 'locations', 'locations_boost', 'locations_geo',
  'restrict_value', 'language',
])

/** Allowed DaData API params for geolocate beyond lat/lon/count (whitelist). */
const ALLOWED_REVERSE_PARAMS = new Set(['radius_meters', 'language'])

// Per-IP rate limit for both operations. Reverse is usually drag-driven so
// we are generous; the 400ms debounce + in-memory dedup in the client should
// keep real traffic far under this. Redis-backed so counters survive across
// Node instances; falls back to in-memory when REDIS_URL is absent.
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 60

/**
 * Read the DaData token at request time, not module-load time. Lets test
 * harnesses flip the env between cases via `vi.stubEnv`. In prod the env
 * is fixed for the process lifetime, so the read is cheap.
 */
function getToken(): string {
  return process.env.DADATA_TOKEN ?? ''
}

/**
 * Build a 401 response with the RFC 7235 §4.1 WWW-Authenticate challenge.
 * The `reason` is logged at debug (route-internal) and surfaced as a
 * machine-readable `error_param` to clients — never leak token internals,
 * but a "missing_bearer" vs "expired" distinction helps client SDKs hint
 * the right remediation to users (sign in vs refresh token).
 */
function unauthorized(reason: string): NextResponse {
  return NextResponse.json(
    { error: 'Unauthorized', error_param: reason },
    {
      status: 401,
      headers: {
        // The realm value is informational; clients don't act on it.
        'WWW-Authenticate': 'Bearer realm="qleex-bff"',
      },
    },
  )
}

/**
 * Once-per-process WARN when the token is missing AND a real request hits
 * the route. Without this, an ops-side rotation that drops the env var
 * would silently degrade autocomplete to "no suggestions" with zero log
 * signal — easy to miss until users complain.
 */
let tokenMissingWarned = false
function warnOnceTokenMissing() {
  if (!tokenMissingWarned) {
    tokenMissingWarned = true
    console.warn(
      '[dadata] DADATA_TOKEN is not set — suggest/reverse calls will return empty arrays. ' +
        'Set DADATA_TOKEN in the environment to enable address autocomplete.',
    )
  }
}

/** Test-only: reset the once-per-process WARN flag between cases. */
export function __resetTokenWarnedForTests() {
  tokenMissingWarned = false
}

export async function POST(req: NextRequest) {
  // sameOrigin() matches the posture of session/refresh/logout. A valid Bearer
  // is still enough to authorise the proxy call, but cross-origin callers who
  // somehow obtained a token cannot relay through our DaData quota — keeps
  // parity with the rest of the BFF surface (audit batch 9 N24).
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const op = req.nextUrl.searchParams.get('op')
  const isReverse = op === 'reverse'

  // Auth: `suggest` (address autocomplete) requires a Bearer access token so the
  // proxy can only be driven by signed-in users. `reverse` is allowed
  // ANONYMOUSLY — it powers first-visit city auto-detection (Yandex-Eda style)
  // for new/logged-out visitors — and stays protected by the same-origin check
  // above plus the IP rate-limit + daily DaData quota guard below.
  //
  // Shape-level JWT validation (Phase 9, VB7): structure + exp + sub. We don't
  // verify the signature here — no JWKS endpoint is exposed — but anything
  // short of a real-looking JWT is rejected without leaking detail. RFC 7235
  // §4.1 requires the WWW-Authenticate challenge header on 401 responses; we
  // ship `Bearer` so well-behaved clients know which scheme to retry with.
  if (!isReverse) {
    const accessToken = extractBearerToken(req.headers.get('authorization'))
    if (!accessToken) {
      return unauthorized('missing_bearer')
    }
    const jwtCheck = validateJwtShape(accessToken)
    if (!jwtCheck.ok) {
      return unauthorized(jwtCheck.reason)
    }
  }

  // Client already gone (e.g. a map-drag frame superseded + aborted before we
  // got here)? Do no further work — don't spend a rate-limit token or a DaData
  // quota unit on a response nobody will read.
  if (req.signal?.aborted) {
    return new NextResponse(null, { status: 499 })
  }

  const ip = resolveClientIp(req)
  const limit = await checkRateLimit({ bucket: 'bff:dadata', identifier: ip, windowMs: RATE_WINDOW_MS, max: RATE_MAX })
  // Surface rate-limit metadata to the caller per draft-ietf-httpapi-ratelimit-
  // headers (the de-facto convention) so a client SDK can back off proactively
  // instead of hammering until 429. -1 means "fail-open path / unknown".
  const rateHeaders: Record<string, string> = {}
  if (limit.remaining >= 0) {
    rateHeaders['X-RateLimit-Limit'] = String(RATE_MAX)
    rateHeaders['X-RateLimit-Remaining'] = String(limit.remaining)
    rateHeaders['X-RateLimit-Reset'] = String(Math.ceil(RATE_WINDOW_MS / 1000))
  }
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      {
        status: 429,
        headers: {
          ...rateHeaders,
          // RFC 6585 §4 + RFC 7231 §7.1.3: Retry-After tells clients when to
          // try again. Fixed-window limiter resets after RATE_WINDOW_MS, so
          // the worst-case wait is the window length expressed in seconds.
          'Retry-After': String(Math.ceil(RATE_WINDOW_MS / 1000)),
        },
      },
    )
  }

  const token = getToken()
  if (!token) {
    warnOnceTokenMissing()
    // Empty-suggestions degrade keeps the UX usable (input still accepts free
    // text, map still drops a pin) instead of surfacing a 500 to end-users.
    // Both consumers — searchAddress + reverseGeocode in lib/location/geocoding —
    // already treat `suggestions: []` as "no autocomplete available".
    return NextResponse.json({ suggestions: [] }, { headers: rateHeaders })
  }

  let parsed: unknown
  try {
    parsed = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  // `req.json()` succeeds for any valid JSON, including `null`, arrays,
  // and primitives. The downstream handlers index into `body.query` /
  // `body.lat`, which throws on `null` and gives garbage on the others.
  // A 400 with shape-check is the user-friendly outcome.
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return NextResponse.json({ error: 'Body must be a JSON object' }, { status: 400 })
  }
  const body = parsed as Record<string, unknown>

  if (isReverse) {
    return handleReverse(body, token, rateHeaders, ip, req.signal)
  }
  return handleSuggest(body, token, rateHeaders, ip, req.signal)
}

/**
 * Upstream abort signal: the 3 s budget OR the client going away (map-drag
 * supersede / navigation), whichever fires first — so a cancelled client
 * request actually cancels the DaData HTTP call instead of running to
 * completion for a response nobody reads. Falls back to the timeout alone on
 * runtimes without `AbortSignal.any` (Node < 20).
 */
function upstreamSignal(clientSignal: AbortSignal | undefined): AbortSignal {
  const timeout = AbortSignal.timeout(3_000)
  if (clientSignal && typeof AbortSignal.any === 'function') {
    return AbortSignal.any([timeout, clientSignal])
  }
  return timeout
}

/** Daily-quota gate: degrade to empty (FE → manual entry) once the cap is hit. */
async function quotaExhausted(ip: string, rateHeaders: Record<string, string>): Promise<NextResponse | null> {
  const quota = await recordDadataCall(ip)
  if (!quota.exhausted) return null
  return NextResponse.json(
    { suggestions: [] },
    { headers: { ...rateHeaders, 'X-Dadata-Quota': 'exhausted' } },
  )
}

async function handleSuggest(body: Record<string, unknown>, token: string, rateHeaders: Record<string, string>, ip: string, clientSignal?: AbortSignal): Promise<NextResponse> {
  const query = typeof body.query === 'string' ? body.query.slice(0, MAX_QUERY_LENGTH) : ''
  // Open suggestions from the first character — with a city restriction even one
  // letter yields useful in-city streets. Empty query still short-circuits (no
  // quota spent on a blank).
  if (query.trim().length < 1) {
    return NextResponse.json({ suggestions: [] }, { headers: rateHeaders })
  }

  const exhausted = await quotaExhausted(ip, rateHeaders)
  if (exhausted) return exhausted

  const count = typeof body.count === 'number' && Number.isFinite(body.count)
    ? Math.max(1, Math.min(Math.floor(body.count), MAX_COUNT))
    : 7

  const extra: Record<string, unknown> = {}
  for (const key of Object.keys(body)) {
    if (ALLOWED_SUGGEST_PARAMS.has(key)) extra[key] = body[key]
  }

  // F6 — bound upstream wait at 3s. DaData rarely takes longer; at p99 our
  // own 10s edge timeout would be hit by the user anyway. Without this,
  // a hung DaData call blocks the Node worker thread for the platform's
  // default fetch timeout (effectively unbounded), wiping the connection
  // pool under load.
  let res: Response
  try {
    res = await fetch(SUGGEST_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Token ${token}`,
      },
      body: JSON.stringify({ query, count, ...extra }),
      signal: upstreamSignal(clientSignal),
    })
  } catch {
    // Abort (client gone / 3 s timeout) or network error → graceful empty.
    return NextResponse.json({ suggestions: [] }, { status: 504, headers: rateHeaders })
  }

  if (!res.ok) {
    // Log status only — DaData error bodies can echo the request payload
    // (which contains the user's typed query). Keeping context out of the
    // log avoids accidental PII leak through the shared log pipeline.
    console.warn(`[dadata] suggest upstream non-OK: ${res.status}`)
    return NextResponse.json({ suggestions: [] }, { status: 502, headers: rateHeaders })
  }

  const data = await res.json()
  return NextResponse.json({ suggestions: data.suggestions ?? [] }, { headers: rateHeaders })
}

async function handleReverse(body: Record<string, unknown>, token: string, rateHeaders: Record<string, string>, ip: string, clientSignal?: AbortSignal): Promise<NextResponse> {
  const lat = typeof body.lat === 'number' ? body.lat : NaN
  const lon = typeof body.lon === 'number' ? body.lon : NaN
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400, headers: rateHeaders })
  }

  const exhausted = await quotaExhausted(ip, rateHeaders)
  if (exhausted) return exhausted

  const count = typeof body.count === 'number' && Number.isFinite(body.count)
    ? Math.max(1, Math.min(Math.floor(body.count), MAX_COUNT))
    : 1

  const extra: Record<string, unknown> = {}
  for (const key of Object.keys(body)) {
    if (ALLOWED_REVERSE_PARAMS.has(key)) extra[key] = body[key]
  }

  // F6 — see handleSuggest for timeout rationale.
  let res: Response
  try {
    res = await fetch(GEOLOCATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Token ${token}`,
      },
      body: JSON.stringify({ lat, lon, count, ...extra }),
      signal: upstreamSignal(clientSignal),
    })
  } catch {
    // Abort (client gone / 3 s timeout) or network error → graceful empty.
    return NextResponse.json({ suggestions: [] }, { status: 504, headers: rateHeaders })
  }

  if (!res.ok) {
    console.warn(`[dadata] reverse upstream non-OK: ${res.status}`)
    return NextResponse.json({ suggestions: [] }, { status: 502, headers: rateHeaders })
  }

  const data = await res.json()
  return NextResponse.json({ suggestions: data.suggestions ?? [] }, { headers: rateHeaders })
}
