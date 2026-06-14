import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { resolveClientIp, sameOrigin } from '@/lib/server/bff-security'
import { extractBearerToken, validateJwtShape } from '@/lib/server/jwt-shape'
import { checkRateLimit } from '@/lib/server/rate-limit'

/**
 * On-demand revalidation for a master's PUBLIC profile page (`/m/[slug]`).
 *
 * The public page is ISR-cached for 5 min (`revalidate: 300` in
 * `src/app/m/[slug]/page.tsx`). Without this route, a master who changes their
 * avatar / portfolio / profile fields would not see the change on their public
 * page (and neither would clients) for up to 5 minutes. The client calls this
 * route after a successful profile/portfolio mutation to flush that one page's
 * cache immediately while leaving every other master's cache intact.
 *
 * Posture mirrors the rest of the BFF surface (dadata/auth): same-origin +
 * a shape-valid Bearer (signed-in users only) + per-IP rate limit. Revalidating
 * a public page is low-blast-radius (it only triggers a refetch of already-
 * public data), but the auth + rate limit stop anonymous callers from forcing
 * cache-bust storms that amplify load onto the backend.
 */

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/

const RATE_WINDOW_MS = 60_000
const RATE_MAX = 30

function unauthorized(reason: string): NextResponse {
  return NextResponse.json(
    { error: 'Unauthorized', error_param: reason },
    { status: 401, headers: { 'WWW-Authenticate': 'Bearer realm="qleex-bff"' } },
  )
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const accessToken = extractBearerToken(req.headers.get('authorization'))
  if (!accessToken) return unauthorized('missing_bearer')
  const jwtCheck = validateJwtShape(accessToken)
  if (!jwtCheck.ok) return unauthorized(jwtCheck.reason)

  const ip = resolveClientIp(req)
  const limit = await checkRateLimit({ bucket: 'bff:revalidate-master', identifier: ip, windowMs: RATE_WINDOW_MS, max: RATE_MAX })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(RATE_WINDOW_MS / 1000)) } },
    )
  }

  let parsed: unknown
  try {
    parsed = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return NextResponse.json({ error: 'Body must be a JSON object' }, { status: 400 })
  }
  const slug = (parsed as Record<string, unknown>).slug
  if (typeof slug !== 'string' || !SLUG_RE.test(slug)) {
    return NextResponse.json({ error: 'Invalid slug' }, { status: 400 })
  }

  // Revalidate the dynamic page instance for this slug only. This also flushes
  // the generateMetadata fetch (same cached call), so OG tags refresh too.
  revalidatePath(`/m/${slug}`)
  return NextResponse.json({ revalidated: true, slug })
}
