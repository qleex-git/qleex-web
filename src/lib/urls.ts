/**
 * SD-5: URL helpers for subdomain routing.
 *
 * Two layers:
 * - Hostnames (NEXT_PUBLIC_*_HOST) — for host context detection
 * - Origins (NEXT_PUBLIC_*_URL) — for building absolute cross-domain links
 */

import {
  stripPort,
  resolveHostContext,
  sanitizeReturnTo,
  RETURN_TO_POLICY,
  type HostContext,
} from './routes'
import { DEFAULT_PATH_BY_CTX } from './defaultPathByContext'

// ─── Hostnames (env-var-driven, read each call for testability) ──────

export function getClientHost(): string {
  return process.env.NEXT_PUBLIC_CLIENT_HOST || 'localhost'
}

export function getMasterHost(): string {
  return process.env.NEXT_PUBLIC_MASTER_HOST || 'localhost'
}

export function getAdminHost(): string {
  return process.env.NEXT_PUBLIC_ADMIN_HOST || 'localhost'
}

export function getSupportHost(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_HOST || 'localhost'
}

// ─── Origins (for absolute links) ────────────────────────────────────

export function getClientOrigin(): string {
  return process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000'
}

export function getMasterOrigin(): string {
  return process.env.NEXT_PUBLIC_MASTER_URL || 'http://localhost:3000'
}

export function getAdminOrigin(): string {
  return process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3000'
}

export function getSupportOrigin(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_URL || 'http://localhost:3000'
}

export function getOriginForContext(ctx: Exclude<HostContext, 'dev' | 'support' | 'unknown'>): string {
  switch (ctx) {
    case 'client': return getClientOrigin()
    case 'master': return getMasterOrigin()
    case 'admin': return getAdminOrigin()
  }
}

// ─── buildFullPath (DRY pathname + search) ───────────────────────────

/**
 * Combine pathname and search string into a full path.
 * search should be the result of searchParams.toString() (without leading ?).
 */
export function buildFullPath(pathname: string, search: string): string {
  return search ? `${pathname}?${search}` : pathname
}

// ─── buildLocalAuthUrl (same-domain auth redirect) ───────────────────

/**
 * Build a same-domain auth redirect URL.
 *
 * Collapse rules (avoid noise like `/auth?returnTo=%2F` that round-trips):
 *   1. No returnTo                              → '/auth'
 *   2. returnTo === '/'                          → '/auth'  (universal — '/'
 *                                                 round-trips back through
 *                                                 routing to /auth anyway)
 *   3. ctx given AND returnTo === DEFAULT_PATH_BY_CTX[ctx]
 *                                              → '/auth'  (post-auth lands
 *                                                 there by default; preserving
 *                                                 returnTo is redundant)
 *   4. Otherwise                                 → '/auth?returnTo=…'
 *
 * `ctx` is optional for back-compat with legacy callers (they get rules 1-2
 * only). Pass it from layouts that know which subdomain they're on so the
 * default-collision optimisation kicks in (matches V3-review recommendation).
 *
 * Owner: routing — see CODEOWNERS.
 */
export function buildLocalAuthUrl(
  returnTo?: string,
  ctx?: Exclude<HostContext, 'dev' | 'unknown'>,
): string {
  if (!returnTo) return '/auth'
  if (returnTo === '/') return '/auth'
  if (ctx && returnTo === DEFAULT_PATH_BY_CTX[ctx]) return '/auth'
  return `/auth?${RETURN_TO_POLICY.paramName}=${encodeURIComponent(returnTo)}`
}

// ─── joinOrigin (safe origin + path concatenation) ───────────────────

export function joinOrigin(origin: string, path: string): string {
  // Safety: block absolute URLs and protocol-relative (open redirect / XSS)
  if (/^https?:/i.test(path) || path.startsWith('//')) {
    throw new Error(`joinOrigin: refusing absolute/protocol-relative path: ${path}`)
  }
  // Safety: block CRLF injection
  if (path.includes('\r') || path.includes('\n')) {
    throw new Error('joinOrigin: path contains CRLF characters')
  }

  // Normalize origin: strip trailing slash
  const base = origin.endsWith('/') ? origin.slice(0, -1) : origin

  // Normalize path
  if (path === '') return `${base}/`
  if (path.startsWith('?') || path.startsWith('#')) return `${base}/${path}`
  if (!path.startsWith('/')) return `${base}/${path}`
  return `${base}${path}`
}

// ─── URL builders ────────────────────────────────────────────────────

export function toClient(path: string): string {
  return joinOrigin(getClientOrigin(), path)
}

export function toMaster(path: string): string {
  return joinOrigin(getMasterOrigin(), path)
}

export function toAdmin(path: string): string {
  return joinOrigin(getAdminOrigin(), path)
}

export function toSupport(path: string): string {
  return joinOrigin(getSupportOrigin(), path)
}

// ─── Host context detection (env-var-based) ──────────────────────────

/**
 * Resolve host context from hostname string using env vars.
 * Testable core — does not read window.location.
 *
 * 2026-05-23: mirror the server-side `resolveHostContext` semantics now
 * that SUPPORT_POLICY is a full first-class policy. Client-side ctx
 * computation MUST agree with the server-side header `x-host-context` so
 * components branching on `ctx === 'support'` don't render the wrong arm
 * during hydration. The dev convenience block recognises the canonical
 * `<role>.localhost` shorthand without requiring env-var overrides.
 */
export function resolveHostContextFromEnv(host: string): HostContext {
  let h = stripPort(host)
  if (h.startsWith('www.')) h = h.slice(4)
  if (h === getClientHost()) return 'client'
  if (h === getMasterHost()) return 'master'
  if (h === getAdminHost()) return 'admin'
  if (h === getSupportHost() && getSupportHost() !== 'localhost') return 'support'
  // Dev convenience — recognise canonical *.localhost names without
  // requiring NEXT_PUBLIC_*_HOST env overrides on every dev box.
  if (h === 'master.localhost') return 'master'
  if (h === 'admin.localhost') return 'admin'
  if (h === 'support.localhost') return 'support'
  return 'dev'
}

/** Client-side host context. SSR-safe (returns 'dev' on server). */
export function getCurrentHostContext(): HostContext {
  if (typeof window === 'undefined') return 'dev'
  return resolveHostContextFromEnv(window.location.host)
}

export function isClientHost(): boolean {
  return getCurrentHostContext() === 'client'
}

export function isMasterHost(): boolean {
  return getCurrentHostContext() === 'master'
}

export function isAdminHost(): boolean {
  return getCurrentHostContext() === 'admin'
}

export function isSupportHost(): boolean {
  if (typeof window === 'undefined') return false
  let h = stripPort(window.location.host)
  if (h.startsWith('www.')) h = h.slice(4)
  return h === getSupportHost() && getSupportHost() !== 'localhost'
}

// ─── Staging detection (for robots noindex across all contexts) ──────

const STAGING_HOST_PATTERN = /(^|\.)staging\.qleex\.com(:\d+)?$/i

/**
 * Is this a staging deployment? True if either:
 *   (a) NEXT_PUBLIC_STAGING === 'true' (explicit; wins on previews/local)
 *   (b) the request host matches *.staging.qleex.com (DNS fallback)
 *
 * Used by robots.ts and middleware.ts to block crawler indexing on all
 * staging subdomains without touching prod or dev.
 *
 * Must be false in prod — document NEXT_PUBLIC_STAGING=true only for staging
 * deploys. Explicit host-pattern fallback protects against a missing env var.
 */
export function isStagingHost(host: string | null | undefined): boolean {
  if (process.env.NEXT_PUBLIC_STAGING === 'true') return true
  if (!host) return false
  return STAGING_HOST_PATTERN.test(host)
}

// ─── SSR host context (from middleware headers, with fallback) ────────

const VALID_CONTEXTS = new Set<string>(['client', 'master', 'admin', 'dev', 'support'])

/**
 * Read host context in SSR from middleware-set header.
 * Falls back to resolveHostContext from routes.ts if header is absent or invalid.
 */
export function getHostContext(headers: Headers): HostContext {
  const headerValue = headers.get('x-host-context')
  if (headerValue && VALID_CONTEXTS.has(headerValue)) {
    return headerValue as HostContext
  }
  return resolveHostContext(headers.get('host') || '')
}

// ─── Link kind ───────────────────────────────────────────────────────

export type LinkKind = 'internal' | 'external'

/**
 * Determine if href is internal (same-origin, use <Link>) or external (use <a>).
 * Catches: https://, http://, //, javascript:, data:, mailto:, tel:
 */
export function getLinkKind(href: string): LinkKind {
  if (href.startsWith('//')) return 'external'
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return 'external'
  return 'internal'
}

// ─── Auth URL builder ────────────────────────────────────────────────

/**
 * Build auth URL for a specific subdomain with optional returnTo.
 * Invalid returnTo is silently dropped (no param).
 */
export function getAuthUrl(
  ctx: Exclude<HostContext, 'dev' | 'support' | 'unknown'>,
  returnTo?: string,
): string {
  const origin = getOriginForContext(ctx)
  const sanitized = returnTo ? sanitizeReturnTo(returnTo, '', ctx) : ''
  const query = sanitized ? `?returnTo=${encodeURIComponent(sanitized)}` : ''
  return joinOrigin(origin, `/auth${query}`)
}

// ─── Cross-domain href builder ───────────────────────────────────────

/**
 * Build a cross-domain href. If path is /auth with returnTo, uses getAuthUrl
 * for proper sanitization. Otherwise plain joinOrigin.
 */
export function buildCrossDomainHref(
  ctx: Exclude<HostContext, 'dev' | 'support' | 'unknown'>,
  path: string,
  returnTo?: string,
): string {
  if (path === '/auth' && returnTo !== undefined) {
    return getAuthUrl(ctx, returnTo)
  }
  return joinOrigin(getOriginForContext(ctx), path)
}

// ─── toCtxPath (single source of truth for short vs internal paths) ──

/**
 * Build a context-aware path. On prod hosts (currentCtx === targetCtx) returns
 * the short path. On dev, prepends the internal prefix (e.g. /master/dashboard).
 * Client paths never get a prefix.
 */
export function toCtxPath(
  targetCtx: Exclude<HostContext, 'dev' | 'unknown'>,
  shortPath: string,
  currentCtx: HostContext,
): string {
  if (targetCtx === 'client') return shortPath
  if (currentCtx === targetCtx) return shortPath
  return `/${targetCtx}${shortPath}`
}

// ─── getPostLogoutHref ──────────────────────────────────────────────

/**
 * Return the href to redirect to after logout.
 * Strategy: same-origin /auth on every host (avoids cross-domain CORS).
 */
export function getPostLogoutHref(
  _currentCtx: HostContext,
  options?: { reason?: 'expired' | 'manual' },
): { href: string; isExternal: boolean } {
  const query = options?.reason === 'expired' ? '?reason=expired' : ''
  return { href: `/auth${query}`, isExternal: false }
}

// ─── DEV_INTERNAL_PREFIXES ──────────────────────────────────────────

/** Prefixes that have their own chrome (sidebar/bottom nav) in dev mode */
export const DEV_INTERNAL_PREFIXES = ['/master', '/admin', '/support', '/concepts'] as const
