import 'server-only'

/**
 * Minimal zero-dep JWT *shape* validation for BFF proxy gates.
 *
 * What this does NOT do:
 *   - signature verification (no JWKS endpoint exposed; backend owns auth)
 *   - audience / issuer / scope checks (backend AT verify covers these)
 *
 * What it DOES catch — substantially stronger than the previous regex
 * (`^Bearer\s+[A-Za-z0-9._-]{20,}$`) which trivially admitted any padded
 * string of 20+ characters:
 *   - 3-segment structure (`header.payload.signature`)
 *   - base64url-decodable payload
 *   - payload is a JSON object
 *   - `exp` claim present, numeric, not yet expired (with 30s leeway)
 *   - `sub` claim present and non-blank
 *
 * Defense-in-depth layout for `/api/dadata` (audit-2026-05-09 Phase 9, VB7):
 *   sameOrigin gate  → blocks cross-origin abuse of our proxy
 *   shape check      → blocks unsigned hand-crafted "Bearer aaaa…" probes
 *   IP rate limit    → caps damage if a same-origin XSS leaks a real token
 *   backend AT verify→ the cryptographic truth, applied on every backend call
 *
 * Audit-2026-05-09 finding VB7.
 */
export interface JwtShapeOk {
  ok: true
}
export interface JwtShapeBad {
  ok: false
  reason:
    | 'malformed_format'
    | 'malformed_base64'
    | 'malformed_payload_json'
    | 'payload_not_object'
    | 'missing_or_invalid_exp'
    | 'expired'
    | 'missing_or_invalid_sub'
}

export type JwtShapeResult = JwtShapeOk | JwtShapeBad

const EXP_LEEWAY_SECONDS = 30 // tolerate small clock skew between our edge and the backend's iat clock

export function validateJwtShape(token: string, nowEpochSeconds: number = Math.floor(Date.now() / 1000)): JwtShapeResult {
  const parts = token.split('.')
  if (parts.length !== 3) {
    return { ok: false, reason: 'malformed_format' }
  }
  // header presence is enough; we don't enforce `alg` because we don't verify
  // signatures here. payload is what we care about.
  // Wave 11a — `parts[1]` is `string | undefined` under
  // `noUncheckedIndexedAccess`; the `parts.length !== 3` guard above
  // narrows it to definitely-defined.
  let payloadJson: string
  try {
    payloadJson = base64UrlDecode(parts[1]!)
  } catch {
    return { ok: false, reason: 'malformed_base64' }
  }
  let payload: unknown
  try {
    payload = JSON.parse(payloadJson)
  } catch {
    return { ok: false, reason: 'malformed_payload_json' }
  }
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, reason: 'payload_not_object' }
  }
  const p = payload as Record<string, unknown>
  if (typeof p.exp !== 'number' || !Number.isFinite(p.exp)) {
    return { ok: false, reason: 'missing_or_invalid_exp' }
  }
  if (p.exp + EXP_LEEWAY_SECONDS < nowEpochSeconds) {
    return { ok: false, reason: 'expired' }
  }
  if (typeof p.sub !== 'string' || p.sub.trim() === '') {
    return { ok: false, reason: 'missing_or_invalid_sub' }
  }
  return { ok: true }
}

/**
 * Extract the raw token bytes from an `Authorization: Bearer <token>` header
 * value. Returns null if the header is absent or malformed. Whitespace handling
 * is intentionally strict (single space) per RFC 6750 §2.1.
 */
export function extractBearerToken(authHeader: string | null | undefined): string | null {
  if (!authHeader) return null
  const m = authHeader.match(/^Bearer\s+(.+)$/)
  if (!m) return null
  // Wave 11a — `m[1]` is `string | undefined` under
  // `noUncheckedIndexedAccess`. The regex has one capture group that
  // always matches when `m` is non-null.
  return m[1]!.trim()
}

function base64UrlDecode(input: string): string {
  // Convert base64url → base64 (RFC 7515 §2). atob is available in Edge / Node 18+.
  const padding = input.length % 4
  const padded = padding === 0 ? input : input + '='.repeat(4 - padding)
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/')
  // atob produces a binary string; decode the UTF-8 bytes ourselves so
  // multi-byte characters in claims (cyrillic names in `name`, etc.) survive.
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new TextDecoder('utf-8').decode(bytes)
}
