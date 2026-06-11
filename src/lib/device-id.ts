const STORAGE_KEY = 'qleex-device-id'
const COOKIE_KEY = 'qleex_did'
// ~400 days — the browser ceiling for cookie lifetime. The deviceId is a stable,
// non-secret device binding; the longer it survives the fewer re-binds users hit.
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60

/**
 * Stable device identifier, SHARED across every *.qleex.com sub-app via a cookie.
 *
 * Why a cookie and not just localStorage: the refresh-token cookie (`qleex_rt`)
 * is scoped to `.qleex.com` and shared across client / master / admin / support,
 * and the backend BINDS each refresh token to the deviceId presented at mint. If
 * the deviceId lived only in per-origin localStorage, a session minted on one
 * subdomain would present a DIFFERENT deviceId when refreshed on another →
 * `REFRESH_DEVICE_MISMATCH` → logout. A `.qleex.com` cookie makes the deviceId
 * identical everywhere, so the shared refresh cookie actually works cross-subdomain.
 *
 * Read order: cookie → localStorage (migration seed) → generate. Seeding the
 * cookie from an existing localStorage value preserves the id the CURRENT
 * subdomain's live RT is already bound to → no forced logout on rollout.
 *
 * The id is NOT a secret (it's an anti-theft binding, not an authenticator), so a
 * JS-readable cookie is the same trust level as today's localStorage.
 */
export function getDeviceId(): string | undefined {
  // SSR-safe: we read/write document.cookie, so gate on `document`.
  if (typeof document === 'undefined') return undefined

  // 1. Shared cookie wins — identical value on every subdomain.
  const fromCookie = readCookie(COOKIE_KEY)
  if (fromCookie) {
    safeLocalSet(fromCookie) // keep localStorage mirrored for legacy readers
    return fromCookie
  }

  // 2. Migration seed: promote an existing per-origin id so the current RT
  //    (bound to it) stays valid; otherwise mint a fresh one.
  //
  //    KNOWN one-time edge (accepted): pre-rollout each subdomain had its OWN
  //    localStorage id. Whichever subdomain runs this FIRST seeds the shared
  //    `.qleex.com` cookie from its id; a second subdomain with a different
  //    pre-rollout id (and a live RT bound to it) then reads the cookie value,
  //    mismatches its own RT → one forced re-login on that secondary subdomain.
  //    Low frequency (concurrent multi-sub sessions only) and self-heals after
  //    the single re-login, so we accept it rather than add a backend migration
  //    window. See the session-resilience runbook.
  const id = safeLocalGet() ?? crypto.randomUUID()

  // 3. Share it going forward (cookie) + mirror (localStorage).
  writeCookie(COOKIE_KEY, id)
  safeLocalSet(id)
  return id
}

function readCookie(name: string): string | undefined {
  const target = `${name}=`
  for (const part of document.cookie.split('; ')) {
    if (part.startsWith(target)) {
      const raw = part.slice(target.length)
      return raw ? decodeURIComponent(raw) : undefined
    }
  }
  return undefined
}

function writeCookie(name: string, value: string): void {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  const domainAttr = cookieDomain()
  const domain = domainAttr ? `; Domain=${domainAttr}` : ''
  document.cookie =
    `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${domain}${secure}`
}

// Mirror bff-security.ts `rtCookieDomain`: shared `.qleex.com` in prod, host-only
// (undefined) on localhost / preview so dev/preview stay single-origin.
function cookieDomain(): string | undefined {
  const host = location.hostname.toLowerCase()
  if (host === 'qleex.com' || host.endsWith('.qleex.com')) return '.qleex.com'
  return undefined
}

function safeLocalGet(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null // private mode / storage disabled
  }
}

function safeLocalSet(value: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // private mode / storage disabled — the cookie is the source of truth anyway
  }
}
