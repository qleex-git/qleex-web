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
 * Owner: routing — see CODEOWNERS.
 */
import type { NextRequest } from 'next/server'

const TRUSTED_PROXY = process.env.TRUST_FORWARDED_HOST === 'true'

export function getRequestHost(req: NextRequest): string {
  if (TRUSTED_PROXY) {
    const xfh = req.headers.get('x-forwarded-host')
    if (xfh) {
      // Take only the first hop (rightmost is closest to client; leftmost is
      // closest to upstream LB which is what we're trusting here).
      const first = xfh.split(',')[0]
      if (first) return first.trim()
    }
  }
  return req.headers.get('host') || ''
}
