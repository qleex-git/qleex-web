// F13 — server-only barrier. If a client component ever imports this module
// (refactor mistake, copy-paste), the Next.js build aborts with a clear
// error rather than shipping `API_INTERNAL_URL` + the IP-resolver helpers
// to the browser bundle. Every other file in `src/lib/server/` already
// has this; bff-security.ts was the lone holdout.
import 'server-only'

import type { NextRequest, NextResponse } from 'next/server'

/**
 * Backend URL for server-to-server calls from BFF route handlers.
 *
 * Uses the server-only API_INTERNAL_URL to avoid shipping the backend URL in the client
 * bundle and, more importantly, to prevent NEXT_PUBLIC_API_URL (public by definition)
 * from being used as a trust boundary. Falls back to NEXT_PUBLIC_API_URL only in dev.
 */
export function internalApiBase(): string {
  const internal = process.env.API_INTERNAL_URL
  if (internal) return internal
  if (process.env.NODE_ENV !== 'production') {
    return process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
  }
  throw new Error('API_INTERNAL_URL is required in production for server BFF routes')
}

/**
 * Verifies the request originated from the same host that is serving it.
 *
 * SameSite=strict cookies already block cross-site CSRF, but do not block a cross-origin
 * same-site attacker (e.g. a script at another qleex.com subdomain hitting this route).
 * Rejecting when Origin and Host disagree closes that gap; apply to every state-changing
 * BFF route that mutates the session cookie.
 */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  const host = req.headers.get('host')
  if (!host) return false
  // F25 — accept requests without an `Origin` header. Same-origin browser
  // navigations (top-level form posts, link clicks turning into POST in
  // some browsers) intentionally omit Origin on safe-method or
  // same-document navigation. Server-to-server callers within our own
  // infra also omit it. The previous `!origin → false` blanket-rejected
  // legitimate calls; SameSite=Strict cookies already cover the
  // cross-site CSRF gap that the Origin check is meant to catch, so
  // missing Origin is not a security failure — only a present Origin
  // that disagrees with Host is.
  if (!origin) return true
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/**
 * Domain for the refresh-token cookie (`qleex_rt`).
 *
 * ALWAYS host-only (returns `undefined`) — the browser scopes the cookie to the
 * EXACT host that set it. This is the session-isolation contract: a session
 * minted on `master.qleex.com` must NOT be visible on `admin.qleex.com` /
 * `support.qleex.com` / the apex, and vice versa. The privileged staff surfaces
 * in particular must never share a session with the consumer surfaces.
 *
 * History: this used to return `.qleex.com` for every sub-app so one cookie was
 * shared across all of them (to paper over an F5-logout bug seen when login
 * happened on one host and the app ran on another). That sharing was the root
 * cause of cross-subdomain session bleed (a master login showing up as logged-in
 * on admin and vice versa). Each surface now logs in on its own host, so a
 * host-only cookie survives same-host F5 while staying isolated across surfaces.
 *
 * See {@link legacyRtCookieDomain} — existing browsers still hold the old
 * `.qleex.com`-scoped cookie, which would shadow the new host-only one; the
 * session/refresh/logout routes explicitly delete it on the next visit.
 *
 * Returns `undefined` unconditionally (no longer request-derived). Kept as a
 * function — not a constant — so the cookie set/delete call sites read uniformly
 * and a future per-host policy can re-thread the request without churn.
 */
export function rtCookieDomain(): string | undefined {
  return undefined
}

/**
 * Domain of the LEGACY shared refresh/device cookie (`.qleex.com`) that predates
 * the host-only cutover. Used ONLY to DELETE that cookie so it stops shadowing
 * the new host-only one — a browser sends BOTH a `.qleex.com` cookie and a
 * host-only cookie of the same name to a subdomain, and `req.cookies.get()` then
 * returns an arbitrary one. Returns `undefined` off the qleex.com family (dev /
 * preview never had a shared cookie to clear).
 */
export function legacyRtCookieDomain(req: NextRequest): string | undefined {
  const host = ((req.headers.get('host') ?? '').split(':')[0] ?? '').toLowerCase()
  if (host === 'qleex.com' || host.endsWith('.qleex.com')) return '.qleex.com'
  return undefined
}

const RT_COOKIE_NAME = 'qleex_rt'

/**
 * Path for the refresh-token cookie (`qleex_rt`).
 *
 * ROOT (`/`) — deliberately NOT the endpoint-scoped `/api/auth` it used to be.
 *
 * Why the change (2026-07, reload-logout root cause): a cookie is keyed by
 * (name, Domain, Path). Scoping `qleex_rt` to `/api/auth` made it the ONLY
 * cookie on the surface with a non-root path, and on a COLD refresh (hard
 * reload / PWA relaunch — no in-memory access token, so the silent refresh is
 * the only thing standing between the user and a logout) the browser was
 * withholding it from `POST /api/auth/refresh` → the BFF saw no cookie → 401
 * "No session" → the client classified that as a definitive logout. Every other
 * (Path=/) cookie was delivered; only the path-scoped RT was dropped. Serving it
 * at `/` removes the sole failure differentiator and guarantees delivery on
 * every same-origin request from any cold-start context — the always-on,
 * native-app-like session behaviour (VK / MAX web) we require on mobile.
 *
 * Security is unchanged: `HttpOnly` already blocks JS access, the endpoint is
 * `sameOrigin()`-guarded + per-IP rate-limited, and the RT is single-use +
 * rotated. Path-scoping bought effectively nothing here and cost the session.
 */
export const RT_COOKIE_PATH = '/'

// Mirrors `COOKIE_KEY` / `COOKIE_MAX_AGE` in `src/lib/device-id.ts` — the client
// owns the value, this module only re-stamps it with a server `Set-Cookie`.
const DEVICE_COOKIE_NAME = 'qleex_did'
const DEVICE_COOKIE_MAX_AGE = 400 * 24 * 60 * 60

/**
 * Re-stamp the `qleex_did` device cookie SERVER-SIDE.
 *
 * The client mints and reads this id (`src/lib/device-id.ts`), but a cookie written
 * through `document.cookie` is capped at 7 days by WebKit ITP, while the server-set
 * 30-day `qleex_rt` is not. A returning Safari/iOS user therefore arrived with a live
 * refresh token and a REGENERATED device id. Delivering the same value via
 * `Set-Cookie` here exempts it from that cap, so the binding survives as long as the
 * session does.
 *
 * Host-only (no `Domain`) and `Path=/`, mirroring exactly what `device-id.ts` writes —
 * a differently-scoped cookie of the same name would coexist, not replace, and the
 * browser could then send the wrong one.
 *
 * Not `HttpOnly` on purpose — `device-id.ts` must still read it, and the id is an
 * anti-theft binding rather than an authenticator (same trust level as localStorage).
 * No-op when the client hasn't sent one yet; the client mints it on first load.
 *
 * MUST be called BEFORE `clearStaleRtCookies` — it goes through `res.cookies.*`,
 * which re-serialises the whole `set-cookie` header and would drop the raw expiry
 * lines that function appends.
 */
export function persistDeviceCookie(res: NextResponse, req: NextRequest): void {
  // A browser on *.qleex.com can still hold BOTH the legacy `.qleex.com`-shared
  // device cookie and the host-only one, and `req.cookies.get` picks arbitrarily
  // between same-named cookies (the same hazard documented for qleex_rt above).
  // Re-stamping the shared value host-only would resurrect it in a scope neither
  // `device-id.clearLegacySharedCookie` nor the logout route can reach — a
  // one-way transition that collapses the per-surface binding. When we can't
  // tell which one we're holding, do nothing: the client re-mints on next load.
  if ((req.headers.get('cookie')?.match(/(?:^|[;\s])qleex_did=/g)?.length ?? 0) > 1) return
  const did = req.cookies.get(DEVICE_COOKIE_NAME)?.value
  // Exactly the shape the client writes (crypto.randomUUID → UUIDv4).
  // Never echo back arbitrary input: the value lands in a response header.
  if (!did || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(did)) return
  res.cookies.set(DEVICE_COOKIE_NAME, did, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DEVICE_COOKIE_MAX_AGE,
  })
}

/**
 * Evict EVERY historical `qleex_rt` scope this app has ever set, so none can
 * shadow the current cookie (`Path=/`, host-only). A cookie is uniquely keyed by
 * (name, Domain, Path): setting the current cookie at `Path=/` does NOT overwrite
 * an old `Path=/api/auth` cookie of the same name — the browser keeps BOTH, and a
 * stale/duplicate `qleex_rt` is exactly the debris that made the browser send the
 * wrong one or withhold delivery. We therefore emit an explicit expiry for every
 * scope used before the `Path=/` cutover:
 *   1. host-only `Path=/api/auth`   (the pre-cutover scope)
 *   2. `.qleex.com` `Path=/api/auth` (the even-earlier cross-subdomain scope)
 *   3. `.qleex.com` `Path=/`         (defensive: any root-scoped legacy shared one)
 *
 * Raw `set-cookie` headers (NOT `res.cookies.delete`) because Next's
 * `ResponseCookies` keys its map by NAME only — a `.delete` would collapse into
 * (and clobber) the freshly-set host-only `Path=/` cookie. Distinct Domain/Path
 * lines are separate cookies to the browser, so they coexist. MUST be called
 * AFTER all `res.cookies.*` mutations (those re-serialise the header).
 */
export function clearStaleRtCookies(res: NextResponse, req: NextRequest): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  // 1) Prior HOST-ONLY cookie scoped to /api/auth — no Domain attr = host-only.
  res.headers.append(
    'set-cookie',
    `${RT_COOKIE_NAME}=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
  )
  // 2) + 3) Legacy `.qleex.com`-shared cookie at both historical paths.
  const domain = legacyRtCookieDomain(req)
  if (domain) {
    res.headers.append(
      'set-cookie',
      `${RT_COOKIE_NAME}=; Path=/api/auth; Domain=${domain}; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
    )
    res.headers.append(
      'set-cookie',
      `${RT_COOKIE_NAME}=; Path=/; Domain=${domain}; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
    )
  }
}

// F26 — Cloudflare IPv4 + IPv6 ranges (https://www.cloudflare.com/ips/).
// Used by `resolveClientIp` below to decide whether to trust the
// `cf-connecting-ip` header. Static list refreshed manually; Cloudflare
// updates these prefixes rarely (years between changes). Annual review.
const CF_IPV4 = [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22',
  '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20',
  '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
  '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
]
const CF_IPV6 = [
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32',
  '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
]

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  let acc = 0
  for (const p of parts) {
    const n = Number(p)
    if (!Number.isInteger(n) || n < 0 || n > 255) return null
    acc = (acc * 256 + n) >>> 0
  }
  return acc
}

function ipv4InCidr(ip: string, cidr: string): boolean {
  const [net, bitsStr] = cidr.split('/')
  if (net == null || bitsStr == null) return false
  const ipInt = ipv4ToInt(ip)
  const netInt = ipv4ToInt(net)
  const bits = Number(bitsStr)
  if (ipInt == null || netInt == null || !Number.isFinite(bits)) return false
  if (bits === 0) return true
  const mask = (~0 << (32 - bits)) >>> 0
  return (ipInt & mask) === (netInt & mask)
}

function ipv6Normalize(ip: string): bigint | null {
  // Minimal IPv6 parser: expands `::`, rejects malformed input. Returns the
  // 128-bit value as a bigint or null. Sufficient for prefix matching;
  // doesn't validate every edge case of RFC 5952.
  if (!ip.includes(':')) return null
  let head: string[] = []
  let tail: string[] = []
  if (ip.includes('::')) {
    const [h, t] = ip.split('::')
    head = h ? h.split(':') : []
    tail = t ? t.split(':') : []
  } else {
    head = ip.split(':')
  }
  const totalParts = head.length + tail.length
  if (totalParts > 8) return null
  const fill = new Array(8 - totalParts).fill('0')
  const parts = [...head, ...fill, ...tail]
  // ES2017 target — use BigInt() constructor calls, not `0n` literals.
  let result = BigInt(0)
  const SHIFT = BigInt(16)
  for (const p of parts) {
    const n = parseInt(p || '0', 16)
    if (!Number.isFinite(n) || n < 0 || n > 0xffff) return null
    result = (result << SHIFT) | BigInt(n)
  }
  return result
}

function ipv6InCidr(ip: string, cidr: string): boolean {
  const [net, bitsStr] = cidr.split('/')
  if (net == null || bitsStr == null) return false
  const ipBig = ipv6Normalize(ip)
  const netBig = ipv6Normalize(net)
  const bits = Number(bitsStr)
  if (ipBig == null || netBig == null || !Number.isFinite(bits)) return false
  if (bits <= 0) return true
  const shift = BigInt(128 - bits)
  return (ipBig >> shift) === (netBig >> shift)
}

function isCloudflareIp(ip: string): boolean {
  if (ip.includes(':')) return CF_IPV6.some((cidr) => ipv6InCidr(ip, cidr))
  return CF_IPV4.some((cidr) => ipv4InCidr(ip, cidr))
}

/**
 * Best-effort client IP resolution for rate-limit / anti-abuse purposes.
 *
 * Order: Cloudflare (CF-CIDR-guarded) → explicit `x-real-ip` from the reverse
 * proxy → leftmost XFF entry. The leftmost XFF entry is attacker-controllable
 * (a caller can rotate a spoofed `X-Forwarded-For` per request), so it is NOT a
 * trust boundary.
 *
 * In PRODUCTION, qleex.com's nginx edge always sets `x-real-ip`, which is the
 * primary and normal path. When neither the CF-validated `cf-connecting-ip` nor
 * `x-real-ip` is present in production, the raw XFF is NOT trusted — we bucket
 * such requests into the shared conservative `'unknown'` value rather than an
 * attacker-chosen one, so a spoofed XFF cannot defeat the per-IP limiter.
 *
 * In non-production (dev/test, no proxy chain) the XFF fallback is kept so local
 * development still gets a per-IP value.
 */
export function resolveClientIp(req: NextRequest): string {
  // F26 — trust `cf-connecting-ip` only when the request actually arrived
  // from a Cloudflare edge. Without this guard, an attacker on a non-CF
  // path could spoof a target user's IP to bypass per-IP rate limits.
  // In dev we don't have a CF chain, so the previous "trust if present"
  // behaviour is preserved gated on NODE_ENV.
  const cf = req.headers.get('cf-connecting-ip')?.trim()
  if (cf) {
    if (process.env.NODE_ENV !== 'production') return cf
    // Validate the CF-origin claim ONLY against the trusted `x-real-ip` set by
    // our own nginx edge. Do NOT fall back to X-Forwarded-For here: XFF is the
    // attacker-controlled "claimed origin", so an attacker reaching the app
    // directly could send cf-connecting-ip:<victim> + x-forwarded-for:<a real
    // CF-CIDR ip> and pass this check. When x-real-ip is absent the CF claim is
    // unverifiable → treat it as untrusted and fall through.
    const upstream = req.headers.get('x-real-ip')?.trim()
    if (upstream && isCloudflareIp(upstream)) return cf
    // Unverifiable / off-CF cf-connecting-ip → spoofed; fall through.
  }
  const real = req.headers.get('x-real-ip')?.trim()
  if (real) return real
  // In production the leftmost XFF entry is attacker-controllable and there is
  // no trusted proxy that guarantees it, so do NOT attribute to it — bucket to
  // the shared conservative 'unknown'. Locally (no proxy chain) keep the XFF
  // fallback so dev still gets a per-IP value.
  if (process.env.NODE_ENV !== 'production') {
    const xff = extractFirstXff(req)
    if (xff) return xff
  }
  return 'unknown'
}

function extractFirstXff(req: NextRequest): string | null {
  const xff = req.headers.get('x-forwarded-for')
  if (!xff) return null
  const first = xff.split(',')[0]?.trim()
  return first || null
}
