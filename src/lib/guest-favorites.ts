/**
 * Guest favourites — the on-device half of the favourites feature.
 *
 * An anonymous visitor browsing the catalog can tap the heart and have it
 * stick. Their picks live here, in localStorage, until they sign in; at that
 * point {@link mergeGuestFavoritesInto} folds them into the account.
 *
 * ── The merge rule (the whole contract in one line) ────────────────────────
 *   account_after = account_before ∪ guest
 * A UNION. The merge only ever ADDs. It never removes, and in particular it
 * never *toggles*: a master the account already had favourited is skipped, not
 * flipped off. Guest storage is cleared only for the ids that are provably in
 * the account afterwards (added + skipped); anything transiently refused stays
 * on the device and is retried on the next merge, and only a TERMINAL refusal
 * (see {@link isTerminalRejection}) is dropped without being retried. A failed
 * merge cannot lose a visitor's picks.
 *
 * ── Privacy ───────────────────────────────────────────────────────────────
 * This is strictly-functional storage: it exists only to deliver the thing the
 * visitor explicitly asked for by tapping a heart (a wishlist, in the same
 * class as a shopping cart), it is never read by an analytics sink, it never
 * leaves the device until the visitor authenticates, and it is not used to
 * profile or target anyone. So it is NOT gated on the ANALYTICS consent that
 * `ConsentService` / the consent store govern — gating it would break the
 * feature for every visitor who declined stats without protecting anything.
 * The analytics *events* about favouriting still go through `track()`, which
 * already applies the consent gate. Entries also carry a timestamp and expire
 * after {@link GUEST_FAVORITES_TTL_MS} so a shared device does not keep a
 * stale behavioural record indefinitely.
 *
 * ── Hygiene ───────────────────────────────────────────────────────────────
 * Versioned envelope (`{ v, items }`) so a future format change is detected
 * instead of exploding; capped at {@link GUEST_FAVORITES_MAX} (the server's own
 * `FavoriteService.MAX_FAVORITES`) so a visitor cannot grow it without bound;
 * every read is total — corrupt, hand-edited, absent, or unreadable storage
 * yields an empty list and never throws.
 */

export const GUEST_FAVORITES_KEY = 'qleex-guest-favorites'

/** Bump when the persisted shape changes. An unrecognised version is dropped. */
export const GUEST_FAVORITES_SCHEMA_VERSION = 1

/** Mirrors backend `FavoriteService.MAX_FAVORITES` — a guest cannot stage more
 *  than an account can hold, so the merge can never be rejected for size. */
export const GUEST_FAVORITES_MAX = 100

/** 30 days. Beyond that the pick is stale intent, not a saved master. */
export const GUEST_FAVORITES_TTL_MS = 30 * 24 * 60 * 60 * 1000

/** Same-tab change signal. Cross-tab is covered by the native `storage` event,
 *  which by spec does NOT fire in the tab that performed the write. */
const CHANGE_EVENT = 'qleex:guest-favorites-changed'

interface GuestFavoriteEntry {
  id: string
  /** epoch ms — drives TTL expiry and newest-wins truncation. */
  at: number
}

interface GuestFavoritesEnvelope {
  v: number
  items: GuestFavoriteEntry[]
}

/* ── read ──────────────────────────────────────────────────────────────── */

function rawRead(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(GUEST_FAVORITES_KEY)
  } catch {
    return null // private mode / storage disabled / blocked by policy
  }
}

/**
 * Total parse: any shape that is not exactly what we wrote degrades to `[]`
 * (or to the subset of entries that are individually well-formed).
 */
function parse(raw: string | null): GuestFavoriteEntry[] {
  if (!raw) return []

  let decoded: unknown
  try {
    decoded = JSON.parse(raw)
  } catch {
    return []
  }

  if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) return []

  const envelope = decoded as Partial<GuestFavoritesEnvelope>
  // Unknown / future version: a downgrade or a hand-edit. Do not guess at it.
  if (envelope.v !== GUEST_FAVORITES_SCHEMA_VERSION) return []
  if (!Array.isArray(envelope.items)) return []

  const cutoff = Date.now() - GUEST_FAVORITES_TTL_MS
  const seen = new Set<string>()
  const out: GuestFavoriteEntry[] = []

  for (const item of envelope.items) {
    if (typeof item !== 'object' || item === null) continue
    const { id, at } = item as Partial<GuestFavoriteEntry>
    if (typeof id !== 'string' || id.length === 0) continue
    if (typeof at !== 'number' || !Number.isFinite(at)) continue
    if (at < cutoff) continue
    if (seen.has(id)) continue
    seen.add(id)
    out.push({ id, at })
  }

  // Over-sized payload (older cap, another tab, hand-edit): keep the newest.
  return out.length > GUEST_FAVORITES_MAX ? out.slice(out.length - GUEST_FAVORITES_MAX) : out
}

/**
 * Snapshot cache. `useSyncExternalStore` calls `getSnapshot` on every render
 * and requires a stable reference when nothing changed, otherwise React loops.
 * Keying the cache on the raw string also makes a cross-tab write (which only
 * changes the raw string) invalidate it for free.
 */
let cacheRaw: string | null = null
let cacheEntries: GuestFavoriteEntry[] = []
let cacheIds: readonly string[] = []
let cacheSet: ReadonlySet<string> = new Set()
let cachePrimed = false

function snapshot(): { entries: GuestFavoriteEntry[]; ids: readonly string[]; set: ReadonlySet<string> } {
  const raw = rawRead()
  if (cachePrimed && raw === cacheRaw) {
    return { entries: cacheEntries, ids: cacheIds, set: cacheSet }
  }
  cacheRaw = raw
  cachePrimed = true
  cacheEntries = parse(raw)
  cacheIds = cacheEntries.map((e) => e.id)
  cacheSet = new Set(cacheIds)
  return { entries: cacheEntries, ids: cacheIds, set: cacheSet }
}

/** Saved master ids, oldest first. Never throws. */
export function readGuestFavorites(): readonly string[] {
  return snapshot().ids
}

/** Saved master ids as a Set. Reference-stable while storage is unchanged. */
export function readGuestFavoriteSet(): ReadonlySet<string> {
  return snapshot().set
}

/**
 * Stable empty snapshot for SSR / hydration. Reading localStorage during the
 * server render is impossible and reading it during the hydration render would
 * mismatch, so the server snapshot is always "no guest favourites" and the
 * subscription delivers the real set immediately after mount.
 */
const EMPTY_SET: ReadonlySet<string> = new Set()
export function getGuestFavoritesServerSnapshot(): ReadonlySet<string> {
  return EMPTY_SET
}

/* ── write ─────────────────────────────────────────────────────────────── */

function commit(entries: GuestFavoriteEntry[]): void {
  if (typeof window === 'undefined') return
  const payload: GuestFavoritesEnvelope = { v: GUEST_FAVORITES_SCHEMA_VERSION, items: entries }
  try {
    window.localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(payload))
  } catch {
    // Quota / private mode. Best-effort: the in-memory cache below still makes
    // the current page session behave, and the next cold visit starts clean.
  }
  cachePrimed = false
  notify()
}

export type AddGuestFavoriteResult = 'added' | 'exists' | 'full'

/**
 * Add a master to guest storage.
 * `'exists'` — already saved (idempotent, no write).
 * `'full'`   — at {@link GUEST_FAVORITES_MAX}. We refuse rather than evicting
 *              the oldest pick: silently dropping a master the visitor saved is
 *              worse than telling them the shelf is full, and it keeps the
 *              guest set within what the account can accept at merge time.
 */
export function addGuestFavorite(masterId: string): AddGuestFavoriteResult {
  const { entries } = snapshot()
  if (entries.some((e) => e.id === masterId)) return 'exists'
  if (entries.length >= GUEST_FAVORITES_MAX) return 'full'
  commit([...entries, { id: masterId, at: Date.now() }])
  return 'added'
}

export function removeGuestFavorite(masterId: string): void {
  const { entries } = snapshot()
  const next = entries.filter((e) => e.id !== masterId)
  if (next.length === entries.length) return
  commit(next)
}

export function clearGuestFavorites(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(GUEST_FAVORITES_KEY)
  } catch {
    // ignore — see commit()
  }
  cachePrimed = false
  notify()
}

/* ── subscription ──────────────────────────────────────────────────────── */

function notify(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/**
 * Subscribe to guest-favourite changes from this tab AND from other tabs.
 * Two tabs stay consistent because both read the same key and both invalidate
 * their snapshot cache on the `storage` event.
 */
export function subscribeGuestFavorites(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}

  const onStorage = (e: StorageEvent) => {
    // `key === null` is a `localStorage.clear()` from another tab.
    if (e.key !== null && e.key !== GUEST_FAVORITES_KEY) return
    cachePrimed = false
    onChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/* ── merge ─────────────────────────────────────────────────────────────── */

/**
 * Mirrors the backend `BulkFavoriteRejectionReason`. Typed as a union rather
 * than a closed enum on purpose: the server may grow a reason before this
 * client knows about it, and {@link isTerminalRejection} treats anything it
 * does not recognise as transient — an unknown verdict must never be a licence
 * to throw a visitor's pick away.
 */
export type BulkFavoriteRejectionReason = 'NOT_FOUND' | 'NOT_AVAILABLE' | 'LIMIT_REACHED'

export interface BulkFavoriteRejection {
  masterId: string
  reason: BulkFavoriteRejectionReason
}

/** The `POST /api/v1/app/favorites/bulk` response payload. */
export interface BulkFavoritesOutcome {
  added: string[]
  skipped: string[]
  rejected: BulkFavoriteRejection[]
}

/**
 * TERMINAL rejections — the ones it is correct to stop retrying.
 *
 * `NOT_FOUND` is the only one. Master ids are UUIDs, so an id with no profile
 * behind it has no path back to existing; retrying it is pure waste and would
 * pin a dead entry in the visitor's storage until the TTL swept it.
 *
 * Everything else is TRANSIENT and stays on the device:
 *  - `NOT_AVAILABLE` — the master exists but is currently hidden (paused,
 *    blocked, back in moderation, owner suspended). Every one of those is
 *    reversible.
 *  - `LIMIT_REACHED` — the account is full; freeing a slot makes the same id
 *    succeed.
 *  - anything this client does not recognise (see the type note above).
 *
 * The retry is not unbounded even for transient reasons: a retained entry keeps
 * its ORIGINAL timestamp (see {@link mergeGuestFavoritesInto}), so
 * {@link GUEST_FAVORITES_TTL_MS} still expires it.
 */
const TERMINAL_REJECTION_REASONS: ReadonlySet<string> = new Set<BulkFavoriteRejectionReason>([
  'NOT_FOUND',
])

export function isTerminalRejection(reason: string): boolean {
  return TERMINAL_REJECTION_REASONS.has(reason)
}

export interface GuestFavoritesMergeResult {
  /** Newly added to the account by this merge. */
  added: string[]
  /** Already favourited server-side — deliberately untouched, and safe to clear. */
  skipped: string[]
  /** Transiently refused (or never answered for); retained for the next attempt. */
  failed: string[]
  /** Terminally refused; removed from the device and never retried. */
  dropped: string[]
}

/**
 * Fold guest favourites into the signed-in account. UNION only — see the file
 * header for the rule.
 *
 * `addFavorites` is injected (rather than imported) so the merge stays a pure,
 * directly-testable function and so the caller owns retry/cache-invalidation.
 *
 * **One call.** This used to issue N sequential POSTs to
 * `POST /api/v1/app/favorites/{masterId}` because no bulk endpoint existed —
 * N write transactions, N full evictions of the `masters-list` and
 * `master-profile` caches, N possible milestone fan-outs. It now issues a
 * single `POST /api/v1/app/favorites/bulk`, which does all of that once and
 * answers with a per-id verdict.
 *
 * **What gets cleared from the device** (the rule that must not regress):
 * only ids provably in the account afterwards — `added` (we just put them
 * there) plus `skipped` (locally known to be there, or the server said so).
 * A `rejected` id is kept for retry UNLESS its reason is terminal (see
 * {@link isTerminalRejection}), and an id the server did not mention at all is
 * kept too. Retained entries keep their ORIGINAL timestamp so
 * {@link GUEST_FAVORITES_TTL_MS} still bounds the retry loop instead of the
 * merge refreshing it forever.
 *
 * A thrown call (offline, 5xx, 400) retains everything that was not already
 * proven to be on the account. A failed merge cannot lose a visitor's picks.
 */
export async function mergeGuestFavoritesInto(
  serverIds: ReadonlySet<string>,
  addFavorites: (masterIds: string[]) => Promise<BulkFavoritesOutcome>,
): Promise<GuestFavoritesMergeResult> {
  const { entries } = snapshot()
  if (entries.length === 0) return { added: [], skipped: [], failed: [], dropped: [] }

  // The non-destructive core: already on the account → leave it alone.
  // Blind-toggling here is exactly the bug that would UNFAVOURITE it.
  const skipped = entries.map((e) => e.id).filter((id) => serverIds.has(id))
  const toSend = entries.map((e) => e.id).filter((id) => !serverIds.has(id))

  const finish = (result: GuestFavoritesMergeResult): GuestFavoritesMergeResult => {
    if (result.failed.length === 0) {
      clearGuestFavorites()
    } else {
      const retain = new Set(result.failed)
      commit(entries.filter((e) => retain.has(e.id)))
    }
    return result
  }

  if (toSend.length === 0) {
    return finish({ added: [], skipped, failed: [], dropped: [] })
  }

  let outcome: BulkFavoritesOutcome
  try {
    outcome = await addFavorites(toSend)
  } catch {
    return finish({ added: [], skipped, failed: toSend, dropped: [] })
  }

  const sent = new Set(toSend)
  const added = (outcome.added ?? []).filter((id) => sent.has(id))
  const serverSkipped = (outcome.skipped ?? []).filter((id) => sent.has(id))
  const dropped: string[] = []
  const failed: string[] = []

  const accountedFor = new Set([...added, ...serverSkipped])
  for (const rejection of outcome.rejected ?? []) {
    if (!sent.has(rejection.masterId) || accountedFor.has(rejection.masterId)) continue
    accountedFor.add(rejection.masterId)
    if (isTerminalRejection(rejection.reason)) {
      dropped.push(rejection.masterId)
    } else {
      failed.push(rejection.masterId)
    }
  }

  // Anything the server never mentioned is NOT provably in the account.
  // Retain it rather than assume — assuming is how a pick gets lost.
  for (const id of toSend) {
    if (!accountedFor.has(id)) failed.push(id)
  }

  return finish({ added, skipped: [...skipped, ...serverSkipped], failed, dropped })
}
