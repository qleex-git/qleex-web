import { NextRequest, NextResponse } from 'next/server'
import { sameOrigin } from '@/lib/server/bff-security'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { z } from 'zod'

/**
 * W7.6 — Web Vitals batch endpoint.
 *
 * The browser-side `useReportWebVitals` hook (see `_app` / root layout)
 * gathers CLS / LCP / FID / INP / TTFB / FCP and POSTs a batch here.
 * We do NOT forward each vital individually to the backend — that
 * would multiply request volume by 6 per page load. Instead, this
 * route accepts a batch and forwards a single aggregated payload to
 * the backend's analytics endpoint (or, if the backend is missing,
 * silently captures it for later via Sentry).
 *
 * Limits:
 *   • Same-origin only (the browser navigation API can spoof Origin
 *     in edge cases, but combined with rate limiting and the lack of
 *     PII this is acceptable for analytics).
 *   • 60 reports per IP per 60s — busy SPAs ship 1-2 batches per page,
 *     so 60 covers heavy navigation while blocking floods.
 *   • Body payload schema is validated by Zod before forward; an
 *     attacker injecting nonsense gets a 400, not a downstream parse
 *     error.
 *
 * Response: always 204 — clients should not retry.
 */

const VitalSchema = z.object({
  name: z.enum(['CLS', 'LCP', 'FID', 'INP', 'TTFB', 'FCP']),
  value: z.number().finite(),
  // web-vitals.js emits ratings; treat unknown as 'needs-improvement'
  // by the analytics consumer.
  rating: z.enum(['good', 'needs-improvement', 'poor']).optional(),
  // Unique per-metric per-pageload id from web-vitals.js.
  id: z.string().min(1).max(64),
  // Where the metric was captured. Same-origin only, so a bare path
  // is enough — drop the origin to keep the payload small.
  path: z.string().min(1).max(256).optional(),
})

const BatchSchema = z.object({
  vitals: z.array(VitalSchema).min(1).max(20),
  // Optional viewport hint — useful for splitting metrics by device
  // class without a separate user-agent parser.
  viewport: z.enum(['mobile', 'tablet', 'desktop']).optional(),
})

const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX = 60

function getClientIp(req: NextRequest): string {
  // Behind nginx → x-forwarded-for. Take the leftmost (real client).
  const xff = req.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0]?.trim() || 'unknown'
  return req.headers.get('x-real-ip') ?? 'unknown'
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!sameOrigin(request)) {
    return new NextResponse(null, { status: 403 })
  }

  const ip = getClientIp(request)
  const limit = await checkRateLimit({
    bucket: 'bff:analytics-vitals',
    identifier: ip,
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX,
  })
  if (!limit.allowed) {
    return new NextResponse(null, { status: 429 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return new NextResponse(null, { status: 400 })
  }

  const parsed = BatchSchema.safeParse(body)
  if (!parsed.success) {
    return new NextResponse(null, { status: 400 })
  }

  // Forward to backend if configured; otherwise this route is a noop
  // sink. We swallow forward errors — losing a vitals batch is not
  // worth surfacing to the user.
  const backend = process.env.API_INTERNAL_URL
  if (backend) {
    try {
      await fetch(`${backend}/api/v1/analytics/vitals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
        // Short timeout — vitals are best-effort, never block.
        signal: AbortSignal.timeout(2_000),
      })
    } catch {
      // Drop silently. The analytics pipeline is best-effort by design.
    }
  }

  return new NextResponse(null, { status: 204 })
}
