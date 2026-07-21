import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'

import {
  GUEST_FAVORITES_KEY,
  GUEST_FAVORITES_MAX,
  GUEST_FAVORITES_SCHEMA_VERSION,
  GUEST_FAVORITES_TTL_MS,
  addGuestFavorite,
  clearGuestFavorites,
  mergeGuestFavoritesInto,
  readGuestFavoriteSet,
  readGuestFavorites,
  removeGuestFavorite,
  subscribeGuestFavorites,
  type BulkFavoriteRejectionReason,
} from '../guest-favorites'

function seed(raw: string) {
  window.localStorage.setItem(GUEST_FAVORITES_KEY, raw)
}

function stored(): { v: number; items: { id: string; at: number }[] } {
  return JSON.parse(window.localStorage.getItem(GUEST_FAVORITES_KEY)!)
}

beforeEach(() => {
  window.localStorage.clear()
  clearGuestFavorites()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('guest favorites storage', () => {
  it('round-trips an added id', () => {
    expect(addGuestFavorite('m1')).toBe('added')
    expect(readGuestFavorites()).toEqual(['m1'])
    expect(readGuestFavoriteSet().has('m1')).toBe(true)
  })

  it('persists a versioned envelope, not a bare array', () => {
    addGuestFavorite('m1')
    const parsed = stored()
    expect(parsed.v).toBe(GUEST_FAVORITES_SCHEMA_VERSION)
    expect(parsed.items[0]!.id).toBe('m1')
    expect(typeof parsed.items[0]!.at).toBe('number')
  })

  it('is idempotent — re-adding the same id reports "exists" and does not duplicate', () => {
    addGuestFavorite('m1')
    expect(addGuestFavorite('m1')).toBe('exists')
    expect(readGuestFavorites()).toEqual(['m1'])
  })

  it('removes an id', () => {
    addGuestFavorite('m1')
    addGuestFavorite('m2')
    removeGuestFavorite('m1')
    expect(readGuestFavorites()).toEqual(['m2'])
  })

  it('removing an id that is not stored is a no-op', () => {
    addGuestFavorite('m1')
    removeGuestFavorite('nope')
    expect(readGuestFavorites()).toEqual(['m1'])
  })

  it('keeps insertion order, oldest first', () => {
    addGuestFavorite('a')
    addGuestFavorite('b')
    addGuestFavorite('c')
    expect(readGuestFavorites()).toEqual(['a', 'b', 'c'])
  })

  it('returns a stable Set reference while storage is unchanged', () => {
    addGuestFavorite('m1')
    expect(readGuestFavoriteSet()).toBe(readGuestFavoriteSet())
  })

  it('returns a NEW Set reference after storage changes', () => {
    addGuestFavorite('m1')
    const before = readGuestFavoriteSet()
    addGuestFavorite('m2')
    expect(readGuestFavoriteSet()).not.toBe(before)
  })
})

describe('guest favorites — cap', () => {
  it('refuses to grow past GUEST_FAVORITES_MAX and reports "full"', () => {
    for (let i = 0; i < GUEST_FAVORITES_MAX; i++) {
      expect(addGuestFavorite(`m${i}`)).toBe('added')
    }
    expect(addGuestFavorite('one-too-many')).toBe('full')
    expect(readGuestFavorites()).toHaveLength(GUEST_FAVORITES_MAX)
    expect(readGuestFavoriteSet().has('one-too-many')).toBe(false)
  })

  it('an id already stored is still "exists" (not "full") at the cap', () => {
    for (let i = 0; i < GUEST_FAVORITES_MAX; i++) addGuestFavorite(`m${i}`)
    expect(addGuestFavorite('m0')).toBe('exists')
  })

  it('truncates an over-sized payload on read, keeping the newest entries', () => {
    const items = Array.from({ length: GUEST_FAVORITES_MAX + 25 }, (_, i) => ({
      id: `m${i}`,
      at: Date.now(),
    }))
    seed(JSON.stringify({ v: GUEST_FAVORITES_SCHEMA_VERSION, items }))
    const ids = readGuestFavorites()
    expect(ids).toHaveLength(GUEST_FAVORITES_MAX)
    expect(ids[ids.length - 1]).toBe(`m${GUEST_FAVORITES_MAX + 24}`)
    expect(ids).not.toContain('m0')
  })
})

describe('guest favorites — corrupt / hostile / absent storage', () => {
  it('returns empty when nothing is stored', () => {
    expect(readGuestFavorites()).toEqual([])
    expect(readGuestFavoriteSet().size).toBe(0)
  })

  it.each([
    ['not json at all', 'not-json{{{'],
    ['null', 'null'],
    ['a bare string', '"m1"'],
    ['a number', '42'],
    ['a bare array (pre-envelope shape)', '["m1","m2"]'],
    ['envelope with non-array items', JSON.stringify({ v: 1, items: { m1: true } })],
    ['envelope with no items key', JSON.stringify({ v: 1 })],
  ])('never throws and returns empty for %s', (_label, raw) => {
    seed(raw)
    expect(() => readGuestFavorites()).not.toThrow()
    expect(readGuestFavorites()).toEqual([])
  })

  it('drops an unknown/future schema version rather than trusting it', () => {
    seed(JSON.stringify({ v: 999, items: [{ id: 'm1', at: Date.now() }] }))
    expect(readGuestFavorites()).toEqual([])
  })

  it('filters out individually malformed entries but keeps the good ones', () => {
    seed(
      JSON.stringify({
        v: GUEST_FAVORITES_SCHEMA_VERSION,
        items: [
          { id: 'good1', at: Date.now() },
          { id: 42, at: Date.now() },
          { at: Date.now() },
          null,
          'nope',
          { id: 'good2', at: 'not-a-number' },
          { id: 'good3', at: Date.now() },
        ],
      }),
    )
    expect(readGuestFavorites()).toEqual(['good1', 'good3'])
  })

  it('de-duplicates ids that appear twice in a hand-edited payload', () => {
    seed(
      JSON.stringify({
        v: GUEST_FAVORITES_SCHEMA_VERSION,
        items: [
          { id: 'm1', at: Date.now() - 3000 },
          { id: 'm1', at: Date.now() - 2000 },
          { id: 'm2', at: Date.now() - 1000 },
        ],
      }),
    )
    expect(readGuestFavorites()).toEqual(['m1', 'm2'])
  })

  it('drops entries older than the TTL', () => {
    const now = Date.now()
    seed(
      JSON.stringify({
        v: GUEST_FAVORITES_SCHEMA_VERSION,
        items: [
          { id: 'stale', at: now - GUEST_FAVORITES_TTL_MS - 1000 },
          { id: 'fresh', at: now },
        ],
      }),
    )
    expect(readGuestFavorites()).toEqual(['fresh'])
  })

  it('never throws when localStorage itself throws (private mode / disabled)', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    try {
      expect(readGuestFavorites()).toEqual([])
      expect(() => addGuestFavorite('m1')).not.toThrow()
      expect(() => removeGuestFavorite('m1')).not.toThrow()
      expect(() => clearGuestFavorites()).not.toThrow()
    } finally {
      getItem.mockRestore()
      setItem.mockRestore()
    }
  })
})

describe('guest favorites — subscription (cross-tab + same-tab)', () => {
  it('notifies subscribers on a same-tab write', () => {
    const cb = vi.fn()
    const unsub = subscribeGuestFavorites(cb)
    addGuestFavorite('m1')
    expect(cb).toHaveBeenCalled()
    unsub()
  })

  it('notifies subscribers on another tab\'s storage event for our key', () => {
    const cb = vi.fn()
    const unsub = subscribeGuestFavorites(cb)
    window.dispatchEvent(new StorageEvent('storage', { key: GUEST_FAVORITES_KEY }))
    expect(cb).toHaveBeenCalledTimes(1)
    unsub()
  })

  it('ignores storage events for unrelated keys', () => {
    const cb = vi.fn()
    const unsub = subscribeGuestFavorites(cb)
    window.dispatchEvent(new StorageEvent('storage', { key: 'qleex-city' }))
    expect(cb).not.toHaveBeenCalled()
    unsub()
  })

  it('stops notifying after unsubscribe', () => {
    const cb = vi.fn()
    subscribeGuestFavorites(cb)()
    addGuestFavorite('m1')
    expect(cb).not.toHaveBeenCalled()
  })
})

/** A bulk endpoint that accepts everything it is handed. */
function bulkAcceptAll() {
  return vi.fn(async (ids: string[]) => ({ added: [...ids], skipped: [], rejected: [] }))
}

/** A bulk endpoint that rejects the named ids with the given reasons. */
function bulkRejecting(reasons: Record<string, BulkFavoriteRejectionReason>) {
  const byId = new Map(Object.entries(reasons))
  return vi.fn(async (ids: string[]) => ({
    added: ids.filter((id) => !byId.has(id)),
    skipped: [] as string[],
    rejected: ids.flatMap((id) => {
      const reason = byId.get(id)
      return reason ? [{ masterId: id, reason }] : []
    }),
  }))
}

describe('mergeGuestFavoritesInto — the merge rule', () => {
  it('is a UNION: sends only the guest picks the account does not already have', async () => {
    addGuestFavorite('guestOnly')
    addGuestFavorite('alreadyOnServer')

    const add = bulkAcceptAll()
    const result = await mergeGuestFavoritesInto(new Set(['alreadyOnServer']), add)

    expect(add).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledWith(['guestOnly'])
    expect(result.added).toEqual(['guestOnly'])
    expect(result.skipped).toEqual(['alreadyOnServer'])
    expect(result.failed).toEqual([])
    expect(result.dropped).toEqual([])
  })

  it('is ONE call, not one per master — that is the whole point of the bulk endpoint', async () => {
    for (let i = 0; i < 25; i++) addGuestFavorite(`m${i}`)
    const add = bulkAcceptAll()

    await mergeGuestFavoritesInto(new Set(), add)

    expect(add).toHaveBeenCalledTimes(1)
    expect(add.mock.calls[0]?.[0]).toHaveLength(25)
  })

  it('NEVER removes: a master favourited server-side is not toggled off', async () => {
    addGuestFavorite('alreadyOnServer')
    const add = bulkAcceptAll()

    const result = await mergeGuestFavoritesInto(new Set(['alreadyOnServer']), add)

    // The merge surface is add-only — there is no delete path to get this wrong.
    expect(add).not.toHaveBeenCalled()
    expect(result.skipped).toEqual(['alreadyOnServer'])
    expect(readGuestFavorites()).toEqual([])
  })

  it('never removes a server favourite that the guest set does not contain', async () => {
    addGuestFavorite('guestOnly')
    const add = bulkAcceptAll()
    const result = await mergeGuestFavoritesInto(new Set(['serverOnly']), add)

    expect(add).toHaveBeenCalledWith(['guestOnly'])
    expect(result.added).toEqual(['guestOnly'])
  })

  it('clears guest storage only after a fully successful merge', async () => {
    addGuestFavorite('a')
    addGuestFavorite('b')
    await mergeGuestFavoritesInto(new Set(), bulkAcceptAll())
    expect(readGuestFavorites()).toEqual([])
  })

  it('treats a server-reported skip as provably-in-the-account and clears it', async () => {
    addGuestFavorite('raced')
    // Another tab merged it between our /ids read and this call.
    const add = vi.fn(async () => ({ added: [], skipped: ['raced'], rejected: [] }))

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.skipped).toEqual(['raced'])
    expect(readGuestFavorites()).toEqual([])
  })

  it('is a no-op (no requests) when there is nothing stored', async () => {
    const add = bulkAcceptAll()
    const result = await mergeGuestFavoritesInto(new Set(['x']), add)
    expect(add).not.toHaveBeenCalled()
    expect(result).toEqual({ added: [], failed: [], skipped: [], dropped: [] })
  })

  it('running the merge twice does not re-send (storage was cleared)', async () => {
    addGuestFavorite('a')
    const add = bulkAcceptAll()
    await mergeGuestFavoritesInto(new Set(), add)
    await mergeGuestFavoritesInto(new Set(), add)
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('does not exceed the cap it hands to the server', async () => {
    for (let i = 0; i < GUEST_FAVORITES_MAX + 10; i++) addGuestFavorite(`m${i}`)
    const add = bulkAcceptAll()
    await mergeGuestFavoritesInto(new Set(), add)
    expect(add.mock.calls[0]?.[0].length).toBeLessThanOrEqual(GUEST_FAVORITES_MAX)
  })
})

describe('mergeGuestFavoritesInto — terminal vs transient rejections', () => {
  it('retains a LIMIT_REACHED rejection: the user can free a slot and retry', async () => {
    addGuestFavorite('ok')
    addGuestFavorite('nospace')
    const add = bulkRejecting({ nospace: 'LIMIT_REACHED' })

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.added).toEqual(['ok'])
    expect(result.failed).toEqual(['nospace'])
    expect(result.dropped).toEqual([])
    expect(readGuestFavorites()).toEqual(['nospace'])
  })

  it('retains a NOT_AVAILABLE rejection: a paused / suspended master can come back', async () => {
    addGuestFavorite('paused')
    const add = bulkRejecting({ paused: 'NOT_AVAILABLE' })

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.failed).toEqual(['paused'])
    expect(readGuestFavorites()).toEqual(['paused'])
  })

  it('DROPS a NOT_FOUND rejection: that id will never resolve, so it is never retried', async () => {
    addGuestFavorite('ok')
    addGuestFavorite('ghost')
    const add = bulkRejecting({ ghost: 'NOT_FOUND' })

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.added).toEqual(['ok'])
    expect(result.dropped).toEqual(['ghost'])
    expect(result.failed).toEqual([])
    expect(readGuestFavorites()).toEqual([])
  })

  it('a terminal rejection is not re-sent on the next merge', async () => {
    addGuestFavorite('ghost')
    const first = bulkRejecting({ ghost: 'NOT_FOUND' })
    await mergeGuestFavoritesInto(new Set(), first)

    const second = bulkAcceptAll()
    await mergeGuestFavoritesInto(new Set(), second)

    expect(second).not.toHaveBeenCalled()
  })

  it('an unrecognised reason is treated as transient — an unknown verdict must not lose a pick', async () => {
    addGuestFavorite('weird')
    const add = vi.fn(async () => ({
      added: [],
      skipped: [],
      rejected: [{ masterId: 'weird', reason: 'SOMETHING_NEW' as BulkFavoriteRejectionReason }],
    }))

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.failed).toEqual(['weird'])
    expect(readGuestFavorites()).toEqual(['weird'])
  })

  it('an id the server did not mention at all is retained, not silently lost', async () => {
    addGuestFavorite('a')
    addGuestFavorite('ignored')
    const add = vi.fn(async () => ({ added: ['a'], skipped: [], rejected: [] }))

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.added).toEqual(['a'])
    expect(result.failed).toEqual(['ignored'])
    expect(readGuestFavorites()).toEqual(['ignored'])
  })

  it('retains every pick when the call fails wholesale (offline)', async () => {
    addGuestFavorite('a')
    addGuestFavorite('b')
    const add = vi.fn().mockRejectedValue(new Error('network'))

    const result = await mergeGuestFavoritesInto(new Set(), add)

    expect(result.added).toEqual([])
    expect(result.failed).toEqual(['a', 'b'])
    expect(readGuestFavorites()).toEqual(['a', 'b'])
  })

  it('a wholesale failure still clears ids already proven to be on the account', async () => {
    addGuestFavorite('onServer')
    addGuestFavorite('pending')
    const add = vi.fn().mockRejectedValue(new Error('network'))

    const result = await mergeGuestFavoritesInto(new Set(['onServer']), add)

    expect(result.skipped).toEqual(['onServer'])
    expect(result.failed).toEqual(['pending'])
    expect(readGuestFavorites()).toEqual(['pending'])
  })

  it('a retry after a transient rejection sends exactly the leftovers', async () => {
    addGuestFavorite('ok')
    addGuestFavorite('nospace')
    await mergeGuestFavoritesInto(new Set(), bulkRejecting({ nospace: 'LIMIT_REACHED' }))

    const retry = bulkAcceptAll()
    // Second pass: the server now also has `ok` (first pass added it).
    const second = await mergeGuestFavoritesInto(new Set(['ok']), retry)

    expect(retry).toHaveBeenCalledWith(['nospace'])
    expect(second.added).toEqual(['nospace'])
    expect(readGuestFavorites()).toEqual([])
  })

  it('a retained pick keeps its ORIGINAL timestamp, so the TTL still expires it', async () => {
    // Otherwise a permanently-stuck-but-transient id would refresh its own
    // expiry on every merge and be retried forever.
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    addGuestFavorite('stuck')
    const at = stored().items[0]?.at

    vi.setSystemTime(new Date('2026-01-20T00:00:00Z'))
    await mergeGuestFavoritesInto(new Set(), bulkRejecting({ stuck: 'LIMIT_REACHED' }))

    expect(at).toBe(new Date('2026-01-01T00:00:00Z').getTime())
    expect(stored().items[0]?.at).toBe(at)

    // Past the TTL it is gone entirely — the retry loop is bounded.
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime() + GUEST_FAVORITES_TTL_MS + 1000)
    expect(readGuestFavorites()).toEqual([])
  })
})
