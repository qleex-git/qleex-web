// Owner: routing — see CODEOWNERS for src/lib/routes.ts + src/middleware.ts.

import { NextRequest, NextResponse } from 'next/server'
import {
  decideDebug,
  getPaymentFallback,
  getUnknownHostMode,
  isOfflineSettlementMode,
  isPaymentPath,
  resolveHostContext,
  type Decision,
  type HostContext,
} from '@/lib/routes'
import { CITY_COOKIE, setCityCookies } from '@/lib/city-cookie'

/**
 * Default city id used to CACHE a GeoIP miss (backend down / no IP / timeout).
 * Mirrors `DEFAULT_CITY.id` in `stores/city.ts` — kept as a local literal so the
 * edge-runtime middleware doesn't pull in the (payments) client store graph.
 */
const GEO_FALLBACK_CITY_ID = 'moscow'

/** TTL for a CACHED detection MISS (backend down / no IP). Short so a transient
 *  outage doesn't lock a cold-cookie visitor to the fallback city for a year. */
const GEO_MISS_CACHE_SECONDS = 60 * 10 // 10 minutes
import { isStagingHost } from '@/lib/urls'
import { getRequestHost } from '@/lib/getRequestHost'
import { classifyUnknownHost } from '@/lib/classifyUnknownHost'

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
  // Derive the bare origin (scheme://host[:port]) for connect-src. The old
  // `apiUrl.replace(/\/api.*$/, '')` mangled `https://api.qleex.com` into the
  // INVALID source `https:/` — the regex matched the `/api` inside `//api.…`
  // and ate the host. URL().origin is correct for both `…/api/v1` and bare
  // origins; fall back to the raw string only if the env value isn't a URL.
  let apiOrigin: string
  try {
    apiOrigin = new URL(apiUrl).origin
  } catch {
    apiOrigin = apiUrl
  }

  // Why: Next.js Fast Refresh uses eval-based source maps for HMR.
  // Without unsafe-eval in dev, hot updates fail silently.
  // Prod uses nonce-based CSP with strict-dynamic — no eval, no unsafe-inline.
  // Stage 4 — Google Identity Services + AppleID JS SDK origins added for
  // the Connected accounts surface. The SDKs load from accounts.google.com
  // and appleid.cdn-apple.com respectively and need script-src + connect-src
  // + frame-src (Google One Tap iframe) allowances. The two `<script>` tags
  // are also flag-gated in app/layout.tsx — when the flag is off the
  // network requests don't even happen, but the CSP allowance is harmless.
  const identitySdkScripts = 'https://accounts.google.com https://appleid.cdn-apple.com'
  // Yandex SmartCaptcha: widget script (captcha.js), its XHR to the validate/API
  // endpoint, and the challenge iframe all live on smartcaptcha.yandexcloud.net.
  // Only loaded when NEXT_PUBLIC_CAPTCHA_PROVIDER=yandex; the allowance is
  // otherwise harmless. Added to script-src (dev path needs it; prod
  // strict-dynamic trusts it transitively) + connect-src + frame-src below.
  const captchaHost = 'https://smartcaptcha.yandexcloud.net'
  const scriptSrc = isDev
    ? `script-src 'self' 'unsafe-eval' 'unsafe-inline' https://telegram.org ${identitySdkScripts} ${captchaHost}`
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://telegram.org https://www.googletagmanager.com ${identitySdkScripts} ${captchaHost}`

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
        // 'unsafe-inline' is REQUIRED for Yandex SmartCaptcha. Its widget injects
        // an inline <style> (position:fixed/z-index for the challenge overlay)
        // with NO CSP nonce — its webpack bundle reads __webpack_require__.nc but
        // nothing sets it, so the nonce path is dead. Without 'unsafe-inline' the
        // overlay loses its styling and renders unstyled at the bottom of the
        // page (overlay computed position:static, y≈doc-height). script-src stays
        // nonce + strict-dynamic, so script-XSS protection is unaffected; this
        // only relaxes the lower-severity injected-<style> vector. captchaHost is
        // kept for any external stylesheet SmartCaptcha may load. Revisit if
        // SmartCaptcha ever propagates a nonce.
        `style-src-elem 'self' 'unsafe-inline' ${captchaHost}`,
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
    // storage.yandexcloud.net: the browser PUTs portfolio photos + avatars
    // straight to Object Storage via a presigned URL (src/lib/upload-api.ts).
    // That fetch() is governed by connect-src — without this entry the upload
    // is blocked by the enforced prod CSP and silently fails in the master LK.
    // BOTH addressing styles are allowed: path-style `storage.yandexcloud.net`
    // AND virtual-hosted `<bucket>.storage.yandexcloud.net` (`*.storage…`) — the
    // presigned host depends on the backend's S3_PATH_STYLE, so cover both or a
    // config flip silently breaks uploads (a CSP host-source does NOT match
    // subdomains without the `*.` wildcard).
    `connect-src 'self' ${apiOrigin} https://qleex.com https://master.qleex.com https://admin.qleex.com https://support.qleex.com https://api.qleex.com https://storage.yandexcloud.net https://*.storage.yandexcloud.net https://*.sentry.io https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://tiles.openfreemap.org https://accounts.google.com https://oauth2.googleapis.com https://appleid.apple.com ${captchaHost}`,
    "font-src 'self' data:",
    // Stage 4 — Google One Tap iframe needs frame-src allowance for
    // accounts.google.com. Apple uses popup not iframe; no frame-src needed.
    // Yandex SmartCaptcha renders its challenge in an iframe from captchaHost.
    `frame-src https://accounts.google.com ${captchaHost}`,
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
      // Master ships a geolocation control: MasterAddressPicker's crosshair
      // button, on /master/profile and /master/onboarding, is how a master pins
      // their studio on the map. Denying it here made that button fail with
      // PERMISSION_DENIED and no dialog — and the UI then told the master to
      // "включите в настройках браузера", advice that could never work, because
      // it was this header refusing, not them. Support has no geolocation UI at
      // all (verified: no AddressPicker/useMapReverse under the support tree),
      // so it keeps the full denial.
      res.headers.set(
        'Permissions-Policy',
        ctx === 'master'
          ? 'camera=(), microphone=(), geolocation=(self)'
          : 'camera=(), microphone=(), geolocation=()',
      )
      break

    case 'admin':
      res.headers.set('X-Frame-Options', 'DENY')
      res.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      res.headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
      res.headers.set('Cross-Origin-Resource-Policy', 'same-site')
      res.headers.set('Referrer-Policy', 'no-referrer')
      // Geolocation stays fully denied in the admin console, on purpose. The one
      // picker here (AddressVerifyCard) edits SOMEONE ELSE'S address, so the
      // operator's own position is never wanted — and the picker is passed
      // `showGeolocate={false}` so no control is rendered that this header would
      // then have to reject. Header and UI agree; nothing prompts.
      res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
      break

    case 'unknown': {
      // Strict CSP for the unknown-host 404 reject path. default-src 'none'
      // blocks scripts/fetches/images/fonts/frames — the inline 404 body has
      // none of those. style-src 'unsafe-inline' allows the embedded <style>
      // tag that styles the branded page (mirrors not-found.tsx visual). No
      // XSS surface — the body is fully middleware-controlled with no user
      // input substitution. HSTS guard is prod-only via the isDev branch.
      const strictCsp =
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
      res.headers.set(cspHeader, strictCsp)
      // Override the F12 Report-Only mirror that line ~155 set with the full
      // production policy — otherwise the reject response leaks the entire
      // connect-src subdomain list + script-src nonce structure to anyone
      // probing an unknown host. Belt-and-braces: set both header names so
      // either is overridden regardless of which one isDev picked above.
      res.headers.set('Content-Security-Policy-Report-Only', strictCsp)
      res.headers.set('Content-Security-Policy', strictCsp)
      res.headers.set('X-Frame-Options', 'DENY')
      res.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      res.headers.set('Cross-Origin-Resource-Policy', 'same-origin')
      res.headers.set('Referrer-Policy', 'no-referrer')
      // Explicitly deny all feature-policy-controlled features. Empty value
      // is interpreted differently across browsers ('no policy' vs 'deny all'),
      // so enumerate the canonical set used on staff subdomains.
      res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
      break
    }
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
      // Forward the nonce on the rewritten request exactly like the `next`
      // branch does — otherwise the rewritten (master/admin canonical) routes
      // never see `x-qleex-nonce` and the root layout reads null → nonce
      // undefined, mismatching the `script-src 'nonce-<X>'` response header.
      const forwardHeaders = new Headers(request.headers)
      if (nonce) forwardHeaders.set('x-qleex-nonce', nonce)
      const res = NextResponse.rewrite(target, { request: { headers: forwardHeaders } })
      applyHeaders(res, decision.headers)
      return res
    }
    case 'reject':
      return buildUnknownHostReject(request, decision.status)
  }
}

// ─── Unknown-host 404 body ───────────────────────────────────────────
//
// Visual structure mirrors src/app/not-found.tsx (the existing global 404 page).
// Edge middleware can't render React, so this is hand-inlined HTML + CSS using
// the same brand tokens (violet→gold gradient, font sizes, copy tone). Keep
// the two files visually in sync when the design changes.
//
// Tokens (matched to qleex globals.css):
//   --raw-violet: #7C3AED
//   --raw-gold:   #D4AF37
//   --foreground / --text-secondary / --surface-base
//
// Why inline + CSP relaxation: the page has a <style> tag (no scripts). CSP
// for the 'unknown' ctx allows style-src 'unsafe-inline' so this <style>
// works. No external assets (no fonts, no images) — bullet-proof on any
// network. Dark-mode media query mirrors LayoutSupportV2 neutral-dark.

function buildUnknownHostReject(request: NextRequest, status: 404): NextResponse {
  const acceptLang = request.headers.get('accept-language') || ''
  // Case-insensitive — browsers vary case of language tags ('en-US' vs 'EN-US').
  // The `_` variant (`en_US`) is accepted too: `_` is in `\w` so `\b` doesn't
  // match between `n` and `_`; spell out the separator class explicitly.
  const lang = /^en\b|^en[-_,;]/i.test(acceptLang) ? 'en' : 'ru'

  const copy = lang === 'ru'
    ? {
        title: '404 — Страница не найдена',
        heading: 'Страница не найдена',
        body: 'Возможно, вы перешли по неверной ссылке или ошиблись в названии поддомена.',
        cta: 'На qleex.com',
      }
    : {
        title: '404 — Page not found',
        heading: 'Page not found',
        body: 'You may have followed a broken link or mistyped the subdomain.',
        cta: 'Go to qleex.com',
      }

  const html =
    `<!doctype html><html lang="${lang}"><head>` +
    `<meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="referrer" content="no-referrer">` +
    `<meta name="robots" content="noindex, nofollow">` +
    `<title>${copy.title}</title>` +
    `<style>` +
    // Brand tokens — synced with globals.css :root.
    `:root{--bg:#FAFAF8;--fg:#1A1625;--muted:#6E6188;--card:#FFFFFF;--violet:#7C3AED;--gold:#D4AF37;--shadow:0 12px 40px rgba(124,58,237,0.08)}` +
    `@media (prefers-color-scheme:dark){:root{--bg:#0F1014;--fg:#FAFAF8;--muted:#B8B9C4;--card:#16171C;--shadow:0 12px 50px rgba(124,58,237,0.20)}}` +
    `*{box-sizing:border-box;margin:0;padding:0}` +
    `body{font-family:-apple-system,BlinkMacSystemFont,"Inter","Helvetica Neue",Arial,sans-serif;background:var(--bg);color:var(--fg);min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:1rem;line-height:1.5}` +
    `.card{max-width:440px;width:100%;text-align:center;padding:48px 32px;background:var(--card);border-radius:28px;box-shadow:var(--shadow)}` +
    // Mirror not-found.tsx font-display + gradient text.
    `.code{font-family:"Lora",Georgia,serif;font-size:100px;font-weight:700;line-height:1;letter-spacing:-0.02em;background:linear-gradient(135deg,var(--violet) 0%,var(--gold) 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;margin-bottom:12px}` +
    `h1{font-family:"Lora",Georgia,serif;font-size:22px;font-weight:700;letter-spacing:-0.01em;color:var(--fg);margin-bottom:8px}` +
    `p{font-size:14px;color:var(--muted);max-width:320px;margin:0 auto 24px}` +
    `a.btn{display:inline-block;padding:12px 24px;background:var(--violet);color:#fff;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;letter-spacing:0.01em;transition:transform 0.15s ease,box-shadow 0.15s ease}` +
    `a.btn:hover{transform:scale(1.02);box-shadow:0 4px 16px rgba(124,58,237,0.3)}` +
    `a.btn:active{transform:scale(0.98)}` +
    `</style>` +
    `</head><body>` +
    `<main class="card" role="main">` +
    `<div class="code" aria-hidden="true">404</div>` +
    `<h1>${copy.heading}</h1>` +
    `<p>${copy.body}</p>` +
    `<a class="btn" href="https://qleex.com/" rel="noreferrer">${copy.cta}</a>` +
    `</main>` +
    `</body></html>`

  return new NextResponse(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      // Vary by Host (CDN must never cache one host's 404 against another)
      // and Accept-Language (body localises).
      'vary': 'Host, Accept-Language',
      'x-robots-tag': 'noindex, nofollow',
    },
  })
}

// ─── Rate-limited observability for unknown-host events ──────────────
// Module-level token bucket — keeps log volume bounded under probe burst.
// Per-edge-instance, in-process: not perfectly accurate across instances,
// but sufficient signal for monitoring (Loki aggregates anyway).

let LOG_TOKENS = 60
let LOG_LAST_REFILL_MS = Date.now()
let LOG_SUPPRESSED_COUNT = 0

function takeLogToken(): { ok: true } | { ok: false; suppressed: number } {
  const now = Date.now()
  const elapsed = now - LOG_LAST_REFILL_MS
  if (elapsed > 60_000) {
    const wasSuppressed = LOG_SUPPRESSED_COUNT
    LOG_TOKENS = 60
    LOG_LAST_REFILL_MS = now
    LOG_SUPPRESSED_COUNT = 0
    if (wasSuppressed > 0) {
      console.warn(JSON.stringify({
        event: 'router.unknown_host_suppressed',
        count: wasSuppressed,
      }))
    }
  }
  if (LOG_TOKENS > 0) {
    LOG_TOKENS--
    return { ok: true }
  }
  LOG_SUPPRESSED_COUNT++
  return { ok: false, suppressed: LOG_SUPPRESSED_COUNT }
}

function emitUnknownHostEvent(
  rawHost: string,
  ruleId: string,
  pathname: string,
  userAgent: string,
): void {
  const token = takeLogToken()
  if (!token.ok) return
  const hostClass = classifyUnknownHost(rawHost)
  const logRaw = process.env.LOG_UNKNOWN_HOST_RAW === 'true'
  // Sync truncation + length signal — no crypto cost on the hot path. The
  // truncation prefix gives operators just enough to recognise repeat probes
  // (e.g. `xn--supp:24`) without exposing a full attacker-supplied string.
  const hostField = logRaw
    ? rawHost.slice(0, 80)
    : `${rawHost.slice(0, 8)}:${rawHost.length}`
  console.warn(JSON.stringify({
    event: 'router.unknown_host',
    mode: getUnknownHostMode(),
    rule: ruleId,
    hostField,
    hostClass,
    path: pathname.split('/')[1] || '/',
    ua: userAgent.slice(0, 80),
  }))
  // Metric counter convention (OpenTelemetry-flavoured):
  //   router_unknown_host_total{mode, host_class, rule}
  // Sentry + OTel sinks pick this up automatically via the global
  // edge runtime instrumentation (observability-v2-plan); nothing
  // else needed here beyond keeping the counter name stable.
}

// ─── Middleware ───────────────────────────────────────────────────────

export async function middleware(request: NextRequest) {
  // Single source of truth for host reading. Gates X-Forwarded-Host behind
  // TRUST_FORWARDED_HOST=true env (default OFF until Phase 0 LB topology
  // is signed off).
  const host = getRequestHost(request)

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

  // Observability for unknown-host events (log-only AND enforce modes).
  // Rate-limited token bucket to survive probe bursts; raw host hashed unless
  // LOG_UNKNOWN_HOST_RAW=true operator override is set.
  if (ruleId === 'unknown-host' || ruleId === 'unknown-host-observed') {
    emitUnknownHostEvent(
      host,
      ruleId,
      request.nextUrl.pathname,
      request.headers.get('user-agent') || '',
    )
  }

  const isDev = isPermissiveCspContext(host)
  const nonce = isDev ? '' : generateNonce()
  const res = applyDecision(decision, request, nonce || undefined)

  // Reject path short-circuits all downstream side-effects (geo, locale,
  // robots-tag, AB bucket). Apply strict 'unknown' security headers and
  // return immediately — the response is a static branded 404 (unknown host
  // OR cross-context path on a known host).
  if (decision.kind === 'reject') {
    setSecurityHeaders(res, 'unknown', '', host)
    // Keep route-debug headers consistent with every other decision kind so
    // cross-context 404s are observable in non-prod (e.g. ruleId 'deny-reject').
    if (process.env.NODE_ENV !== 'production') {
      res.headers.set('x-route-rule', ruleId)
      res.headers.set('x-route-kind', decision.kind)
    }
    return res
  }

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
    } else {
      // Detection MISSED (no IP / backend down / 800 ms timeout). Cache the miss
      // as the default city so we don't re-hit the (possibly struggling) backend
      // on every subsequent page view of this cold-cookie visitor — that
      // 800 ms-per-request retry storm is worst exactly during a backend outage.
      // clarified=NOT_SET keeps the soft confirm plate armed, so a user who
      // isn't actually in the default city can still correct it in one tap.
      // SHORT TTL (10 min): a real detection persists for a year, but a *miss*
      // must expire quickly so a transient backend blip doesn't pin a visitor to
      // Moscow for a year — the next visit after recovery re-detects.
      setCityCookies(res, GEO_FALLBACK_CITY_ID, 'NOT_SET', GEO_MISS_CACHE_SECONDS)
      res.headers.set('x-detected-city-id', GEO_FALLBACK_CITY_ID)
    }
  }

  // SEO: prevent indexing on non-client hosts AND on every staging subdomain
  // (staging wins over ctx — client.staging.qleex.com must not be indexed).
  if (ctx === 'master' || ctx === 'admin' || isStagingHost(host)) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  }

  // Security headers + CSP per host. The 'unknown' ctx is reserved for the
  // reject path (short-circuited above) — for log-only mode where decideDebug
  // returns `ctx: 'unknown'` on a passthrough (kind: 'next'), we MUST NOT
  // apply the strict 'unknown' CSP, which would break the served page. Use
  // 'dev' (the same fallback `resolveHostContext` gives for unmapped hosts),
  // so the client app continues to render with the standard dev CSP.
  const ctxForHeaders: HostContext = ctx === 'unknown' ? 'dev' : ctx
  setSecurityHeaders(res, ctxForHeaders, nonce, host)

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
    // [a-f0-9]{32}\.txt — IndexNow key files in public/ are served as pure
    // static assets (no middleware cookies/host-context wrapping), like robots.
    '/((?!_next/|api/|icons/|manifest|sitemap|robots\\.txt|[a-f0-9]{32}\\.txt|favicon\\.ico|sw\\.js|~offline|healthz|monitoring|__nextjs|\\.well-known/).*)',
  ],
}
