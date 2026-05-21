import 'server-only'

import { NextResponse, type NextRequest } from 'next/server'
import { internalApiBase } from '@/lib/server/bff-security'

// F22 — BFF proxy for the public master QR code endpoint. Previously the
// /master/profile page used `${NEXT_PUBLIC_API_URL}/api/v1/public/masters/
// {id}/qr` directly in <Image src>, which:
//   - Coupled the frontend bundle to the backend host (any backend
//     re-domain or firewall change requires a frontend redeploy).
//   - Forced the browser into a cross-origin image fetch (CORS preflight
//     on every cache miss; OPTIONS round-trip on slow mobile).
//   - Defeated the cross-host CSP `img-src` narrowing (Wave 7 F12) —
//     `img-src 'self'` would have blocked it, forcing the broader
//     allow-list to include the API host explicitly.
//
// This handler proxies the QR PNG byte stream through the BFF. The
// upstream endpoint is unauthenticated (public profile), so no token
// forwarding; we just stream the body and pass through `Content-Type` +
// reasonable cache headers.
//
// Path-param shape matches Next.js app-router conventions in this repo.

const ID_REGEX = /^[a-z0-9-]{1,64}$/i

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params
  if (!ID_REGEX.test(id)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 })
  }

  const base = internalApiBase()
  const url = `${base}/api/v1/public/masters/${encodeURIComponent(id)}/qr`

  let upstream: Response
  try {
    upstream = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'image/png,image/*' },
      // F6 pattern — cap the upstream wait so a degraded backend doesn't
      // block the Node worker indefinitely.
      signal: AbortSignal.timeout(5_000),
    })
  } catch {
    return NextResponse.json({ error: 'upstream timeout' }, { status: 504 })
  }

  if (!upstream.ok) {
    return NextResponse.json({ error: 'upstream error' }, { status: upstream.status })
  }

  // Stream the body through. PNG is the only response shape; we set
  // `Content-Type` defensively even though upstream already sends it.
  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') ?? 'image/png',
      // QR for a master profile is stable enough to cache for hours;
      // immutable per master-id while the master's slug holds. Edge
      // caches will revalidate via the backend's own ETag.
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  })
}
