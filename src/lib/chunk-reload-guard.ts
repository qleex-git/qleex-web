// Recover from stale-bundle "white page" after a deploy.
//
// When a user keeps a tab open across a frontend deploy and then triggers a
// client-side navigation, Next.js tries to `import()` a code-split chunk by its
// OLD content hash. The new container no longer serves that hash → the dynamic
// import rejects with a ChunkLoadError and the route renders blank. The service
// worker doesn't cause this (navigations are network-first, statics are
// immutable-hash cache-first), but it can't fix it either: the in-memory bundle
// is simply pointing at files that vanished.
//
// The fix is a one-shot hard reload: a full document load goes through the SW's
// network-first navigation path, fetching fresh HTML that references the CURRENT
// chunk hashes. A short cooldown prevents an infinite reload loop if the failure
// is actually a persistent server problem (a real 404 on a chunk that should
// exist) rather than a stale-cache transition — in that case the second error is
// allowed to surface to the error boundary instead of looping.

const RELOAD_TS_KEY = 'qleex:chunk-reload-ts'
const COOLDOWN_MS = 10_000

function isChunkLoadError(value: unknown): boolean {
  const msg =
    typeof value === 'string'
      ? value
      : value instanceof Error
        ? `${value.name}: ${value.message}`
        : ''
  if (!msg) return false
  return (
    /ChunkLoadError/i.test(msg) ||
    /Loading chunk [\w-]+ failed/i.test(msg) ||
    /Loading CSS chunk/i.test(msg) ||
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg)
  )
}

function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_TS_KEY) || 0)
    // Within the cooldown a fresh reload already happened — don't loop.
    if (Number.isFinite(last) && Date.now() - last < COOLDOWN_MS) return
    sessionStorage.setItem(RELOAD_TS_KEY, String(Date.now()))
  } catch {
    // sessionStorage unavailable (private mode / quota) — a single reload is
    // still safe, so fall through.
  }
  window.location.reload()
}

let installed = false

export function installChunkReloadGuard() {
  if (typeof window === 'undefined' || installed) return
  installed = true

  window.addEventListener('error', (event) => {
    if (isChunkLoadError(event.error ?? event.message)) reloadOnce()
  })
  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason)) reloadOnce()
  })
}
