const STORAGE_KEY = 'qleex-device-id'
const COOKIE_KEY = 'qleex_did'
// ~400 days — the browser ceiling for cookie lifetime. The deviceId is a stable,
// non-secret device binding; the longer it survives the fewer re-binds users hit.
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60

/**
 * Stable device identifier, HOST-ONLY per surface (one cookie per subdomain).
 *
 * Why a cookie and not just localStorage: the backend BINDS each refresh token
 * to the deviceId presented at mint. The refresh-token cookie (`qleex_rt`) is
 * host-only (per surface), so the deviceId is read+written host-only too — each
 * surface keeps its own stable id, the same id is presented on every same-host
 * refresh, and device-binding holds WITHIN a surface. It deliberately does NOT
 * span subdomains: sessions are isolated per surface (master/admin/support/
 * client), so a shared device id would only help leak a session across them.
 *
 * Read order: host-only cookie → localStorage (migration seed) → generate.
 *
 * Cutover: a legacy `.qleex.com`-shared `qleex_did` from before the isolation
 * change is evicted on first read so it can't shadow the host-only one.
 *
 * The id is NOT a secret (it's an anti-theft binding, not an authenticator), so a
 * JS-readable cookie is the same trust level as today's localStorage.
 */
export function getDeviceId(): string | undefined {
  // SSR-safe: we read/write document.cookie, so gate on `document`.
  if (typeof document === 'undefined') return undefined

  // Evict the legacy `.qleex.com`-shared cookie once per page load so it stops
  // shadowing the host-only one (the browser would send both, same name).
  clearLegacySharedCookie()

  // 1. Existing cookie value wins. (May be the legacy shared value the browser
  //    still sends on this host — we re-pin it host-only below so it stays put.)
  const fromCookie = readCookie(COOKIE_KEY)
  const id = fromCookie ?? safeLocalGet() ?? crypto.randomUUID()

  // 2. Pin it host-only going forward (cookie) + mirror (localStorage).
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
  // host-only (no Domain attr) — scoped to the exact subdomain, mirroring the
  // host-only `qleex_rt` so the device binding stays per-surface.
  document.cookie =
    `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`
}

// One-shot per page load: delete the pre-isolation `.qleex.com`-shared cookie so
// it can't shadow the host-only one. Setting Max-Age=0 with the SAME Domain/Path
// the legacy writer used is the only way to evict it.
let legacyCleared = false
function clearLegacySharedCookie(): void {
  if (legacyCleared) return
  legacyCleared = true
  const host = location.hostname.toLowerCase()
  if (host !== 'qleex.com' && !host.endsWith('.qleex.com')) return
  // Match the original `; Secure` (writeCookie added it on https) — some browsers
  // refuse to delete a Secure cookie unless the deletion directive is also Secure,
  // which would leave the legacy `.qleex.com` did shadowing the host-only one.
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax; Domain=.qleex.com${secure}`
}

/**
 * Reset the one-shot legacy-eviction latch so the next `getDeviceId()` re-runs
 * `clearLegacySharedCookie()`. Called from the client logout path: without this
 * an in-tab re-login (no page reload) keeps `legacyCleared === true`, so a
 * legacy `.qleex.com`-shared `qleex_did` re-introduced between logout and the
 * next login could never be evicted again within the same tab.
 */
export function resetLegacyClearedFlag(): void {
  legacyCleared = false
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
