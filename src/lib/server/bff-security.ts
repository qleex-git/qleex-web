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
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
