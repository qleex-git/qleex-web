import { NextRequest, NextResponse } from 'next/server'
import {
  decideDebug,
  getPaymentFallback,
  isOfflineSettlementMode,
  isPaymentPath,
  resolveHostContext,
  type Decision,
  type HostContext,
} from '@/lib/routes'
import { CITY_COOKIE, setCityCookies } from '@/lib/city-cookie'
import { isStagingHost } from '@/lib/urls'

// ─── Security headers ───────────────────────────────────────────────

function generateNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

/**
 * "Permissive dev CSP" gate.
 *
 * NODE_ENV alone is not enough — a misconfigured staging deploy with
 * NODE_ENV=development would silently turn off CSP enforcement (audit S-FE-MED-1).
 * Require BOTH conditions to relax CSP:
 *   1. NODE_ENV !== 'production'
 *   2. Request host is localhost / 127.0.0.1 / *.local / qleex.test
 * Anything else (including `next start` on a real qleex.com domain) gets the
 * enforced production CSP, even if NODE_ENV happens to be wrong.
 */
function isPermissiveCspContext(host: string): boolean {
  if (process.env.NODE_ENV === 'production') return false
  const h = host.toLowerCase().split(':')[0]
  return h === 'localhost'
    || h === '127.0.0.1'
    || h.endsWith('.local')
    || h.endsWith('.localhost')
    || h === 'qleex.test'
    || h.endsWith('.qleex.test')
}

function buildCsp(ctx: HostContext, nonce: string, host: string): string {
  const isDev = isPermissiveCspContext(host)
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
  const apiOrigin = apiUrl.replace(/\/api.*$/, '')

  // Why: Next.js Fast Refresh uses eval-based source maps for HMR.
  // Without unsafe-eval in dev, hot updates fail silently.
  // Prod uses nonce-based CSP with strict-dynamic — no eval, no unsafe-inline.
  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://telegram.org"
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://telegram.org https://www.googletagmanager.com`

  const frameAncestors = ctx === 'client' || ctx === 'dev'
    ? "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org"
    : "frame-ancestors 'none'"

  // Why split style-src into -elem / -attr:
  //  - style-src-elem 'self' blocks <style> tags injected by third parties / XSS
  //    (all our animation keyframes now live in app/globals.css).
  //  - style-src-attr 'unsafe-inline' is required — React inline style={{...}},
  //    Tailwind arbitrary style attrs, Radix/MapLibre runtime styling all set
  //    DOM `style` attributes. We cannot remove that without a major rewrite.
  //  Fallback behavior: browsers without CSP3 element/attr split fall back
  //  to style-src (declared last) which permits inline for compatibility.
  const styleDirectives = isDev
    ? ["style-src 'self' 'unsafe-inline'"]
    : [
        "style-src-elem 'self'",
        "style-src-attr 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
      ]

  const directives = [
    "default-src 'self'",
    scriptSrc,
    ...styleDirectives,
    "img-src 'self' data: blob: https:",
    // tiles.openfreemap.org serves the vector tile JSON + glyph PBFs for CatalogMapView
    // / LazyMapView. Both are fetched via XHR and therefore need connect-src coverage.
    // (The raster PNG tiles go through img-src via the `https:` allowance above.)
    // DaData suggestions go through /api/dadata proxy — not listed here.
    `connect-src 'self' ${apiOrigin} https://qleex.com https://*.qleex.com https://*.sentry.io https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://tiles.openfreemap.org`,
    "font-src 'self' data:",
    "frame-src 'none'",
    frameAncestors,
    "form-action 'self'",
    // maplibre-gl creates its worker from a blob URL; without blob: the map silently fails to render in prod.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
    ...(isDev ? [] : ['report-uri /api/csp-report']),
  ]

  return directives.join('; ')
}

function setSecurityHeaders(res: NextResponse, ctx: HostContext, nonce: string, host: string): void {
  const isDev = isPermissiveCspContext(host)
  const cspHeader = isDev ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy'

  res.headers.set(cspHeader, buildCsp(ctx, nonce, host))
  res.headers.set('X-Content-Type-Options', 'nosniff')
  res.headers.set('X-DNS-Prefetch-Control', 'off')

  if (!isDev) {
    res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
  }

  switch (ctx) {
    case 'client':
    case 'dev':
      res.headers.set('X-Frame-Options', 'SAMEORIGIN')
      res.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
      res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
      res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)')
      break

    case 'master':
    case 'support':
      res.headers.set('X-Frame-Options', 'DENY')
      res.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      res.headers.set('Cross-Origin-Resource-Policy', 'same-site')
      res.headers.set('Referrer-Policy', 'strict-origin')
      res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
      break

    case 'admin':
      res.headers.set('X-Frame-Options', 'DENY')
      res.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      res.headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
      res.headers.set('Cross-Origin-Resource-Policy', 'same-site')
      res.headers.set('Referrer-Policy', 'no-referrer')
      res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
      break
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────

function toUrlFromRelative(base: URL, pathWithSearch: string): URL {
  const url = new URL(base.href)
  const q = pathWithSearch.indexOf('?')
  if (q === -1) {
    url.pathname = pathWithSearch
    url.search = ''
  } else {
    url.pathname = pathWithSearch.slice(0, q) || '/'
    url.search = pathWithSearch.slice(q)
  }
  return url
}

function applyHeaders(res: NextResponse, headers?: Record<string, string>) {
  if (!headers) return
  for (const [k, v] of Object.entries(headers)) {
    res.headers.set(k, v)
  }
}

// ─── applyDecision ───────────────────────────────────────────────────

export function applyDecision(decision: Decision, request: NextRequest, nonce?: string): NextResponse {
  switch (decision.kind) {
    case 'next': {
      const forwardHeaders = new Headers(request.headers)
      if (nonce) forwardHeaders.set('x-qleex-nonce', nonce)
      const res = NextResponse.next({ request: { headers: forwardHeaders } })
      applyHeaders(res, decision.headers)
      return res
    }
    case 'redirect': {
      const loc = decision.location
      const isAbsolute = /^https?:\/\//i.test(loc)
      const target = isAbsolute ? loc : toUrlFromRelative(request.nextUrl, loc)
      return NextResponse.redirect(target, decision.status)
    }
    case 'rewrite': {
      const target = toUrlFromRelative(request.nextUrl, decision.destination)
      const res = NextResponse.rewrite(target)
      applyHeaders(res, decision.headers)
      return res
    }
  }
}

// ─── Middleware ───────────────────────────────────────────────────────

export async function middleware(request: NextRequest) {
  const host = request.headers.get('host') || ''

  // Offline Settlement Mode — deny payment routes per host context before any
  // rewrite/canonical rule can land us inside a payment page. Same-origin
  // redirect avoids cross-host hop and loop risk (dashboard/root are not in
  // PAYMENT_ROUTES_BY_CONTEXT — invariant verified in routes.test.ts).
  const preCtx = resolveHostContext(host)
  if (preCtx !== 'dev' && isOfflineSettlementMode()
      && isPaymentPath(preCtx, request.nextUrl.pathname)) {
    return NextResponse.redirect(
      new URL(getPaymentFallback(preCtx), request.nextUrl.origin),
      302,
    )
  }

  const { decision, ruleId, ctx } = decideDebug({
    hostHeader: host,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
  })

  const isDev = isPermissiveCspContext(host)
  const nonce = isDev ? '' : generateNonce()
  const res = applyDecision(decision, request, nonce || undefined)

  // ─── Geo bootstrap (HH.ru pattern) ───────────────────────────────
  // First-visit users get an inferred city from Nginx + a non-binding
  // confirmation prompt. Cookie-bearers skip this entirely — fastest path,
  // SSR is already pre-tinted with their city via the cookie.
  //
  // Only on the client subdomain: the master / admin sub-apps don't show
  // a city picker, no point in the bootstrap. Skip on `dev` too (no policy).
  // Skip on internal API routes (the matcher already excludes /api/, but
  // belt-and-braces). Skip if the response is already a redirect — the
  // browser will hit middleware again on the new URL.
  if (
    ctx === 'client'
    && decision.kind !== 'redirect'
    && !request.cookies.get(CITY_COOKIE)
  ) {
    const detected = await detectCityServerSide(request.headers.get('x-real-ip'))
    if (detected) {
      setCityCookies(res, detected.cityId, 'NOT_SET')
      // Pass to RSC via header for instant SSR of the right city without
      // waiting for client-side cookie hydration. Headers are mutable on
      // NextResponse from middleware.
      res.headers.set('x-detected-city-id', detected.cityId)
    }
  }

  // SEO: prevent indexing on non-client hosts AND on every staging subdomain
  // (staging wins over ctx — client.staging.qleex.com must not be indexed).
  if (ctx === 'master' || ctx === 'admin' || isStagingHost(host)) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  }

  // Security headers + CSP per host
  setSecurityHeaders(res, ctx, nonce, host)

  if (process.env.NODE_ENV !== 'production') {
    res.headers.set('x-route-rule', ruleId)
    res.headers.set('x-route-kind', decision.kind)
  }

  return res
}

// ─── Geo detection (server-side) ─────────────────────────────────────────
//
// Calls /api/v1/public/cities/detect on the backend. Pass-through of the
// X-Real-IP header so the backend's ClientIpResolver sees the same TCP
// peer the edge resolved. We never inject X-Forwarded-For ourselves —
// the backend ignores it for geo-resolution by design (Wildberries
// pattern: trust only the edge-set X-Real-IP).
//
// Failure handling: on timeout / 5xx / network error we return null and
// the middleware falls through with no cookie set. Next request retries.
// Hard timeout caps the first-byte latency we can add to a cold-cookie
// visit at 800 ms — beyond that, the user gets the default rather than
// waiting on the geo lookup.
async function detectCityServerSide(
  realIp: string | null,
): Promise<{ cityId: string } | null> {
  if (!realIp) return null
  const apiUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 800)
  try {
    const res = await fetch(`${apiUrl}/api/v1/public/cities/detect`, {
      headers: {
        'X-Real-IP': realIp,
        // Forward a stable user-agent so the backend rate-limiter doesn't
        // flag us as a bot vs. real traffic.
        'User-Agent': 'qleex-web-middleware/1.0',
      },
      // Edge runtime supports AbortSignal in fetch.
      signal: controller.signal,
      // No credentials — this endpoint is anonymous.
      cache: 'no-store',
    })
    if (!res.ok) return null
    const body = (await res.json()) as { data?: { cityId?: string } }
    const cityId = body?.data?.cityId
    return typeof cityId === 'string' && cityId.length > 0 ? { cityId } : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// ─── Matcher (optimization — routes.ts passthrough is the safety net) ─

export const config = {
  matcher: [
    '/((?!_next/|api/|icons/|manifest|sitemap|robots\\.txt|favicon\\.ico|sw\\.js|~offline|healthz|monitoring|__nextjs|\\.well-known/).*)',
  ],
}
