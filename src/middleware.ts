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
  // Wave 11a — split(':')[0] always defined (split returns >=1 element).
  const h = host.toLowerCase().split(':')[0]!
  return h === 'localhost'
    || h === '127.0.0.1'
    || h.endsWith('.local')
    || h.endsWith('.localhost')
    || h === 'qleex.test'
    || h.endsWith('.qleex.test')
}

// F12 — narrow `img-src` allowlist for the Report-Only mirror. Production
// enforcing CSP keeps `https:` wildcard until staging soak proves no
// legitimate image source falls outside this set; the operator then
// flips enforcing→narrow in a follow-up.
//
// Hosts: own CDN + Yandex Object Storage (avatars, portfolio), Google
// OAuth avatar CDN (`lh3.googleusercontent.com`), Telegram avatar CDN
// (`t.me/i/`). MapLibre vector tiles fetch via XHR (connect-src above),
// not img-src; raster tile fallback hosts (if any) need adding here
// when observed in csp-report.
const NARROW_IMG_ALLOWLIST = [
  "'self'", 'data:', 'blob:',
  'https://storage.yandexcloud.net',
  'https://cdn.qleex.com',
  'https://lh3.googleusercontent.com',
  'https://t.me',
].join(' ')

function buildCsp(ctx: HostContext, nonce: string, host: string, narrowImgSrc = false): string {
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
  //
  // Audit-2026-05-09 Phase 8 (HIGH): the production fallback
  // `style-src 'self' 'unsafe-inline'` was previously kept "for browsers without
  // CSP3 element/attr split." That browser cohort (CSP3 lacking) is essentially
  // limited to legacy IE11 / very old Chrome (<73), which we don't support.
  // Keeping the fallback gave a CSP-bypass to those browsers — dropping it
  // closes that gap for everyone.
  const styleDirectives = isDev
    ? ["style-src 'self' 'unsafe-inline'"]
    : [
        "style-src-elem 'self'",
        "style-src-attr 'unsafe-inline'",
      ]

  // F12 — `narrowImgSrc=true` for the Report-Only sibling header in prod
  // (observe-first deploy). Default keeps the permissive wildcard so the
  // enforcing header doesn't change behaviour yet.
  const imgSrcDirective = narrowImgSrc
    ? `img-src ${NARROW_IMG_ALLOWLIST}`
    : "img-src 'self' data: blob: https:"

  const directives = [
    "default-src 'self'",
    scriptSrc,
    ...styleDirectives,
    imgSrcDirective,
    // tiles.openfreemap.org serves the vector tile JSON + glyph PBFs for CatalogMapView
    // / LazyMapView. Both are fetched via XHR and therefore need connect-src coverage.
    // (The raster PNG tiles go through img-src via the `https:` allowance above.)
    // DaData suggestions go through /api/dadata proxy — not listed here.
    // F3: explicit subdomain list instead of `https://*.qleex.com` wildcard.
    // A wildcard would let an XSS or DNS takeover on ANY subdomain bypass
    // CSP. We list only the four sub-apps that actually serve traffic.
    `connect-src 'self' ${apiOrigin} https://qleex.com https://master.qleex.com https://admin.qleex.com https://support.qleex.com https://api.qleex.com https://*.sentry.io https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://tiles.openfreemap.org`,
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

  // F12 — Report-Only mirror with the narrow img-src allowlist. Runs alongside
  // the enforcing header for ~1 week post-deploy so the operator can observe
  // csp-report violations (presumably zero — but a legit asset host that
  // we missed in NARROW_IMG_ALLOWLIST surfaces here without breaking
  // production). When the violation rate is stable at zero, the operator
  // flips by removing the enforcing-permissive path and swapping the narrow
  // version in.
  if (!isDev) {
    res.headers.set('Content-Security-Policy-Report-Only', buildCsp(ctx, nonce, host, true))
  }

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
  //
  // Kill switch: NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED=false short-circuits
  // the bootstrap. Pairs with backend `app.geo.auto-detect-enabled` —
  // emergency disable per docs/runbooks/geo-rollback.md.
  if (
    isGeoAutoDetectEnabled()
    && ctx === 'client'
    && decision.kind !== 'redirect'
    && !request.cookies.get(CITY_COOKIE)
  ) {
    const detected = await detectCityServerSide(request.headers.get('x-real-ip'))
    if (detected) {
      // Source-aware confirmation state: GEOIP / CACHE → ask the user
      // («Похоже, вы в Москве?»). FALLBACK → don't ask — the answer is a
      // hardcoded default Moscow, prompting would be misleading and would
      // fire on dev/staging without the .mmdb installed.
      const clarified = detected.source === 'FALLBACK' ? 'TRUE' : 'NOT_SET'
      setCityCookies(res, detected.cityId, clarified)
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

// Kill switch — set NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED=false in env to
// short-circuit middleware geo-bootstrap. Pairs with backend's
// `app.geo.auto-detect-enabled`. Default ON (matches commit message intent).
// Read inside a function so vitest mocks of process.env take effect per-test.
function isGeoAutoDetectEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED !== 'false'
}

// ─── Geo detection (server-side) ─────────────────────────────────────────
//
// Calls /api/v1/public/cities/detect on the backend.
//
// Trust boundary: we forward the client IP via the custom header
// `X-Qleex-Geo-IP` rather than re-using `X-Real-IP`. Two reasons:
//   1. Nginx is configured to STRIP `X-Qleex-*` from any client-incoming
//      request (see deploy/nginx/qleex.conf), so a malicious user cannot
//      preset this header in their browser to bypass rate-limiting on the
//      backend.
//   2. ClientIpResolver on the backend keeps trusting the standard
//      X-Real-IP / Forwarded chain for ALL OTHER endpoints unchanged —
//      this header is read only by CityDetectionService and only when the
//      connection comes from a trusted proxy (loopback / docker-internal
//      CIDR).
//
// Failure handling: on timeout / 5xx / network error we return null and
// the middleware falls through with no cookie set. Hard 800 ms timeout
// caps the first-byte latency we can add to a cold-cookie visit.
//
// Returns the full backend payload (cityId + source) so the caller can
// distinguish a real GeoIP hit from a Moscow fallback — only the former
// should arm the soft-confirmation banner.
async function detectCityServerSide(
  realIp: string | null,
): Promise<{ cityId: string; source: 'GEOIP' | 'CACHE' | 'FALLBACK' } | null> {
  if (!realIp) return null
  const apiUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 800)
  try {
    const res = await fetch(`${apiUrl}/api/v1/public/cities/detect`, {
      headers: {
        // Custom internal header — not present on client-incoming traffic
        // (Nginx strips X-Qleex-* prefix). Backend trusts only when the
        // connection IP is in the trusted-proxy CIDR.
        'X-Qleex-Geo-IP': realIp,
        // Forward a stable user-agent so the backend rate-limiter doesn't
        // flag us as a bot vs. real traffic.
        'User-Agent': 'qleex-web-middleware/1.0',
      },
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!res.ok) return null
    const body = (await res.json()) as { data?: { cityId?: string; source?: string } }
    const cityId = body?.data?.cityId
    const source = body?.data?.source
    if (typeof cityId !== 'string' || cityId.length === 0) return null
    const validSource = source === 'GEOIP' || source === 'CACHE' || source === 'FALLBACK'
        ? source
        : 'FALLBACK'
    return { cityId, source: validSource }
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
