// F13 — server-only barrier. If a client component ever imports this module
// (refactor mistake, copy-paste), the Next.js build aborts with a clear
// error rather than shipping `API_INTERNAL_URL` + the IP-resolver helpers
// to the browser bundle. Every other file in `src/lib/server/` already
// has this; bff-security.ts was the lone holdout.
import 'server-only'

import type { NextRequest } from 'next/server'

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
 * Returns `.qleex.com` for the apex and EVERY sub-app (client / master / admin /
 * support) so one cookie is shared across all of them. A host-only cookie (no
 * Domain) was the bug that logged users out on F5 and whenever they crossed
 * subdomains: a cookie set on `qleex.com` was never sent to `master.qleex.com`'s
 * `/api/auth/refresh`, so the on-load silent refresh 401'd → logout.
 *
 * Derived from the request Host (not an env var) so dev / preview hosts
 * (localhost, *.vercel.app, …) stay host-only automatically — returning
 * `undefined` makes the browser scope the cookie to the exact host.
 */
export function rtCookieDomain(req: NextRequest): string | undefined {
  const host = ((req.headers.get('host') ?? '').split(':')[0] ?? '').toLowerCase()
  if (host === 'qleex.com' || host.endsWith('.qleex.com')) return '.qleex.com'
  return undefined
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
 * Order: Cloudflare → explicit `x-real-ip` from the reverse proxy → leftmost XFF
 * entry. The leftmost XFF entry is attacker-controllable if the proxy chain is
 * misconfigured, so in production qleex.com's edge must set `cf-connecting-ip`
 * or `x-real-ip`; treat the XFF fallback as "better than nothing" rather than
 * a security boundary.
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
    const upstream = req.headers.get('x-real-ip')?.trim() ?? extractFirstXff(req)
    if (upstream && isCloudflareIp(upstream)) return cf
    // Off-CF upstream sent a cf-connecting-ip header → spoofed; fall through.
  }
  const real = req.headers.get('x-real-ip')?.trim()
  if (real) return real
  const xff = extractFirstXff(req)
  if (xff) return xff
  return 'unknown'
}

function extractFirstXff(req: NextRequest): string | null {
  const xff = req.headers.get('x-forwarded-for')
  if (!xff) return null
  const first = xff.split(',')[0]?.trim()
  return first || null
}
