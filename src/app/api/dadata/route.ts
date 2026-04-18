import { NextRequest, NextResponse } from 'next/server'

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
const DADATA_TOKEN = process.env.DADATA_TOKEN ?? ''

const MAX_QUERY_LENGTH = 200
const MAX_COUNT = 10

/** Allowed DaData API params for suggest beyond query/count (whitelist). */
const ALLOWED_SUGGEST_PARAMS = new Set([
  'from_bound', 'to_bound', 'locations', 'locations_boost',
  'restrict_value', 'language',
])

/** Allowed DaData API params for geolocate beyond lat/lon/count (whitelist). */
const ALLOWED_REVERSE_PARAMS = new Set(['radius_meters', 'language'])

// Per-IP rate limit for both operations. Reverse is usually drag-driven so
// we are generous; the 400ms debounce + in-memory dedup in the client should
// keep real traffic far under this.
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 60
const rateBuckets = new Map<string, { count: number; resetAt: number }>()

function rateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = rateBuckets.get(ip)
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return true
  }
  if (entry.count >= RATE_MAX) return false
  entry.count += 1
  return true
}

export async function POST(req: NextRequest) {
  // Require a Bearer access token so the proxy can only be driven by signed-in
  // users of the platform. The backend enforces AT validity for its own APIs;
  // here we block unauthenticated scrapers from burning DaData quota.
  const authHeader = req.headers.get('authorization') ?? ''
  if (!/^Bearer\s+[A-Za-z0-9._-]{20,}$/.test(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!rateLimit(ip)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  if (!DADATA_TOKEN) {
    return NextResponse.json({ suggestions: [] })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const op = req.nextUrl.searchParams.get('op')
  if (op === 'reverse') {
    return handleReverse(body)
  }
  return handleSuggest(body)
}

async function handleSuggest(body: Record<string, unknown>): Promise<NextResponse> {
  const query = typeof body.query === 'string' ? body.query.slice(0, MAX_QUERY_LENGTH) : ''
  if (query.length < 3) {
    return NextResponse.json({ suggestions: [] })
  }

  const count = typeof body.count === 'number' ? Math.min(body.count, MAX_COUNT) : 7

  const extra: Record<string, unknown> = {}
  for (const key of Object.keys(body)) {
    if (ALLOWED_SUGGEST_PARAMS.has(key)) extra[key] = body[key]
  }

  const res = await fetch(SUGGEST_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Token ${DADATA_TOKEN}`,
    },
    body: JSON.stringify({ query, count, ...extra }),
  })

  if (!res.ok) {
    return NextResponse.json({ suggestions: [] }, { status: 502 })
  }

  const data = await res.json()
  return NextResponse.json({ suggestions: data.suggestions ?? [] })
}

async function handleReverse(body: Record<string, unknown>): Promise<NextResponse> {
  const lat = typeof body.lat === 'number' ? body.lat : NaN
  const lon = typeof body.lon === 'number' ? body.lon : NaN
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 })
  }
  const count = typeof body.count === 'number' ? Math.min(body.count, MAX_COUNT) : 1

  const extra: Record<string, unknown> = {}
  for (const key of Object.keys(body)) {
    if (ALLOWED_REVERSE_PARAMS.has(key)) extra[key] = body[key]
  }

  const res = await fetch(GEOLOCATE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Token ${DADATA_TOKEN}`,
    },
    body: JSON.stringify({ lat, lon, count, ...extra }),
  })

  if (!res.ok) {
    return NextResponse.json({ suggestions: [] }, { status: 502 })
  }

  const data = await res.json()
  return NextResponse.json({ suggestions: data.suggestions ?? [] })
}
