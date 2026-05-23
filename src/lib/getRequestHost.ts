/**
 * Single source of truth for reading the Host header at middleware entry.
 *
 * Trust boundary: `X-Forwarded-Host` is honored ONLY when the operator opts
 * in via the server-only env-var `TRUST_FORWARDED_HOST=true`. Default OFF
 * (closed) — must verify the production ingress topology (Phase 0 of the
 * routing-hardening plan) before enabling. Yandex Cloud LB / Nginx setups
 * commonly rewrite Host directly, in which case XFH trust stays off.
 *
 * Server-only env-var (NO NEXT_PUBLIC_ prefix) — middleware runs at the edge
 * runtime which has access to server env, and we explicitly DO NOT want this
 * flag in the public client bundle.
 *
 * Multi-hop XFH handling: per RFC 7239, when multiple proxies are in the
 * chain each proxy APPENDS its forwarded-from to the comma-separated list,
 * so the LEFTMOST value is the original client-supplied (attacker-controlled)
 * value, and the RIGHTMOST is what the LAST trusted proxy verified. For
 * single-hop setups (the only configuration we currently endorse — Yandex
 * Cloud LB → Next.js direct), XFH has exactly one value and both ends are
 * equivalent. To stay safe against future multi-hop chains, this helper
 * REFUSES to interpret a multi-value XFH and falls back to the Host header.
 * If multi-hop is needed, configure the upstream proxy to STRIP/REPLACE
 * XFH so only one value arrives.
 *
 * Read env per-call (not module-cached) so tests can stub via vi.stubEnv.
 *
 * Owner: routing — see CODEOWNERS.
 */
import type { NextRequest } from 'next/server'

function trustForwardedHost(): boolean {
  return process.env.TRUST_FORWARDED_HOST === 'true'
}

export function getRequestHost(req: NextRequest): string {
  if (trustForwardedHost()) {
    const xfh = req.headers.get('x-forwarded-host')
    // Single-hop only: if a comma appears, we can't safely determine the
    // trusted value without a configured trusted-proxy CIDR (out of scope).
    // Fall back to Host header — the LB's immediate hop is what landed here.
    if (xfh && !xfh.includes(',')) {
      const trimmed = xfh.trim()
      if (trimmed) return trimmed
    }
  }
  return req.headers.get('host') || ''
}
