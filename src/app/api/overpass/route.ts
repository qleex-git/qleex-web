import { NextRequest, NextResponse } from 'next/server'
import { resolveClientIp, sameOrigin } from '@/lib/server/bff-security'
import { extractBearerToken, validateJwtShape } from '@/lib/server/jwt-shape'
import { checkRateLimit } from '@/lib/server/rate-limit'

/**
 * OSM Overpass proxy — fetches building ENTRANCE nodes (подъезды) near a point so
 * the address picker can offer one-tap entrance chips. STRICTLY best-effort:
 * Overpass is a community API with sparse RU entrance coverage, so every failure
 * path (rate limit, timeout, all mirrors down, malformed) returns `{entrances: []}`
 * — the picker degrades to the free-text entrance field, never blocks.
 *
 * Hardening mirrors the DaData proxy: same-origin + Bearer-shape + per-IP rate
 * limit. Plus a 24h server-side cache (entrances don't move) to keep Overpass use
 * minimal and honour fair-use. RU-hosted mirror first (low latency, and avoids the
 * AWS/Azure egress ranges Overpass blocks — our VM is Yandex Cloud, fine).
 */

const OVERPASS_ENDPOINTS = (
  process.env.OVERPASS_ENDPOINTS ??
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter,https://overpass-api.de/api/interpreter'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const ENTRANCE_RADIUS_M = 60
const MAX_ENTRANCES = 12
const FETCH_TIMEOUT_MS = 7000
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 30

const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_MAX = 500
const cache = new Map<string, { at: number; data: Entrance[] }>()

interface Entrance {
  lat: number
  lng: number
  /** Entrance number/label if OSM has one (often absent). */
  ref?: string
}

/** ~11m grid key — entrance sets are identical within a house footprint. */
function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`
}

function cacheGet(key: string): Entrance[] | null {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  // LRU touch
  cache.delete(key)
  cache.set(key, hit)
  return hit.data
}

function cacheSet(key: string, data: Entrance[]): void {
  cache.set(key, { at: Date.now(), data })
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
}

/** Try each mirror until one answers; null if all fail / time out. */
async function queryOverpass(lat: number, lng: number): Promise<Entrance[] | null> {
  const ql = `[out:json][timeout:10];node(around:${ENTRANCE_RADIUS_M},${lat},${lng})["entrance"];out body ${MAX_ENTRANCES};`
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(ql)}`,
        signal: ctrl.signal,
      })
      clearTimeout(timer)
      if (!res.ok) continue
      const json = (await res.json()) as { elements?: Array<{ lat?: number; lon?: number; tags?: Record<string, string> }> }
      const out: Entrance[] = []
      for (const el of json.elements ?? []) {
        if (typeof el.lat !== 'number' || typeof el.lon !== 'number') continue
        const ref = el.tags?.ref ?? el.tags?.['addr:unit'] ?? el.tags?.['addr:flats']
        out.push({ lat: el.lat, lng: el.lon, ref: ref?.slice(0, 16) })
      }
      return out.slice(0, MAX_ENTRANCES)
    } catch {
      clearTimeout(timer)
      // try the next mirror
    }
  }
  return null
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const accessToken = extractBearerToken(req.headers.get('authorization'))
  if (!accessToken || !validateJwtShape(accessToken).ok) {
    // Best-effort feature → degrade rather than challenge.
    return NextResponse.json({ entrances: [] }, { status: 200 })
  }

  const ip = resolveClientIp(req)
  const limit = await checkRateLimit({ bucket: 'bff:overpass', identifier: ip, windowMs: RATE_WINDOW_MS, max: RATE_MAX })
  if (!limit.allowed) {
    return NextResponse.json({ entrances: [] }, { status: 200, headers: { 'Retry-After': String(Math.ceil(RATE_WINDOW_MS / 1000)) } })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ entrances: [] }, { status: 200 })
  }
  const b = (body ?? {}) as Record<string, unknown>
  const lat = typeof b.lat === 'number' ? b.lat : NaN
  const lng = typeof b.lng === 'number' ? b.lng : NaN
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json({ entrances: [] }, { status: 200 })
  }

  const key = cacheKey(lat, lng)
  const cached = cacheGet(key)
  if (cached) return NextResponse.json({ entrances: cached }, { headers: { 'X-Overpass-Cache': 'hit' } })

  const entrances = await queryOverpass(lat, lng)
  if (entrances === null) {
    // Don't cache a transient failure — let the next request retry.
    return NextResponse.json({ entrances: [] }, { status: 200 })
  }
  cacheSet(key, entrances)
  return NextResponse.json({ entrances }, { headers: { 'X-Overpass-Cache': 'miss' } })
}
