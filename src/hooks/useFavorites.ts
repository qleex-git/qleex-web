import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { favoritesApi, mastersApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { hapticTap } from '@/lib/haptics'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import {
  GUEST_FAVORITES_MAX,
  addGuestFavorite,
  getGuestFavoritesServerSnapshot,
  mergeGuestFavoritesInto,
  readGuestFavoriteSet,
  readGuestFavorites,
  removeGuestFavorite,
  subscribeGuestFavorites,
} from '@/lib/guest-favorites'
import type { MasterProfile } from '@/types/api'

export const FAVORITE_IDS_KEY = ['favorite-ids'] as const
export const FAVORITES_KEY = ['favorites'] as const
export const FAVORITES_ENRICHED_KEY = ['favorites-enriched'] as const
export const GUEST_FAVORITES_MASTERS_KEY = ['guest-favorites-masters'] as const

/* ── guest set ─────────────────────────────────────────────────────────── */

/**
 * The visitor's locally-saved master ids. `useSyncExternalStore` (not
 * useState + an effect) so that a write from ANOTHER TAB re-renders this one,
 * and so SSR/hydration uses a stable empty snapshot instead of touching
 * localStorage during render.
 */
function useGuestFavoriteSet(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribeGuestFavorites,
    readGuestFavoriteSet,
    getGuestFavoritesServerSnapshot,
  )
}

/* ── guest → account merge ─────────────────────────────────────────────── */

// Per page-load latch. Every FavoriteButton on the page calls useFavoriteIds,
// so without it a catalog page with 20 hearts would fire 20 merges. Reset when
// the session drops to anonymous, so a logout → login-as-someone-else in the
// same tab still merges whatever the visitor saved in between.
let mergeStarted = false

/** Test seam — the latch is module state and must not leak across cases. */
export function resetGuestMergeLatch(): void {
  mergeStarted = false
}

function invalidateFavorites(qc: QueryClient): void {
  qc.invalidateQueries({ queryKey: [...FAVORITE_IDS_KEY] })
  qc.invalidateQueries({ queryKey: [...FAVORITES_KEY] })
  qc.invalidateQueries({ queryKey: [...FAVORITES_ENRICHED_KEY] })
}

/**
 * Runs the union merge once the account's real favourites have loaded.
 *
 * `serverIds === undefined` means the list is still in flight — we deliberately
 * do NOT merge against a default-empty set. Deciding on unloaded data is the
 * bug the previous single-master late-auth restore was careful to avoid, and it
 * matters more here: merging against an assumed-empty account would re-send
 * every already-favourited master. The bulk endpoint is idempotent (they come
 * back as `skipped`), so it would not corrupt anything, but it is exactly the
 * shape of mistake that becomes a destructive one the day someone "optimises"
 * the skip into a toggle.
 */
function useGuestFavoritesMerge(isAuthenticated: boolean, serverIds: ReadonlySet<string> | undefined) {
  const qc = useQueryClient()

  useEffect(() => {
    if (!isAuthenticated) {
      mergeStarted = false
      return
    }
    if (mergeStarted) return
    if (!serverIds) return // list still loading — decide on real data
    if (readGuestFavorites().length === 0) {
      mergeStarted = true
      return
    }

    mergeStarted = true
    const send = async (masterIds: string[]) => {
      const res = await favoritesApi.addBulk(masterIds)
      const outcome = res.data.data
      // A 200 with no payload is not a verdict — treat it as a failed call so
      // the picks are retained rather than assumed-merged.
      if (!outcome) throw new Error('empty bulk favourites response')
      return outcome
    }

    void mergeGuestFavoritesInto(serverIds, send).then((result) => {
      if (result.added.length > 0) {
        invalidateFavorites(qc)
        track('guest_favorites_merged', {
          added: result.added.length,
          skipped: result.skipped.length,
          failed: result.failed.length,
          dropped: result.dropped.length,
        })
        toast.success(
          result.added.length === 1
            ? 'Сохранённый мастер добавлен в избранное'
            : `Сохранённые мастера (${result.added.length}) добавлены в избранное`,
        )
      }
      // Failures stay on the device (see mergeGuestFavoritesInto) and are
      // retried on the next page load rather than in a tight loop here — the
      // invalidation above changes `serverIds`, and an immediate retry would
      // re-run against a backend that just refused.
    })
  }, [isAuthenticated, serverIds, qc])
}

/* ── ids ───────────────────────────────────────────────────────────────── */

export interface FavoriteIdsResult {
  data: ReadonlySet<string> | undefined
  isLoading: boolean
}

/**
 * The favourite ids for whoever is looking: the account's set when signed in,
 * the device's set when not. A guest never sees `undefined` — there is nothing
 * to fetch, so the hearts are correct on first paint.
 */
export function useFavoriteIds(): FavoriteIdsResult {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const guestIds = useGuestFavoriteSet()

  const query = useQuery({
    queryKey: [...FAVORITE_IDS_KEY],
    queryFn: () => favoritesApi.ids().then((r) => new Set(r.data.data ?? [])),
    enabled: !!isAuthenticated,
    staleTime: 60_000,
  })

  useGuestFavoritesMerge(!!isAuthenticated, query.data)

  return useMemo(
    () =>
      isAuthenticated
        ? { data: query.data, isLoading: query.isLoading }
        : { data: guestIds, isLoading: false },
    [isAuthenticated, query.data, query.isLoading, guestIds],
  )
}

/* ── lists ─────────────────────────────────────────────────────────────── */

export function useFavoritesListEnriched() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  return useQuery({
    queryKey: [...FAVORITES_ENRICHED_KEY],
    queryFn: () => favoritesApi.listEnriched().then((r) => r.data.data ?? []),
    enabled: !!isAuthenticated,
  })
}

export function useFavoritesList() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  return useQuery({
    queryKey: [...FAVORITES_KEY],
    queryFn: () => favoritesApi.list().then((r) => r.data.data ?? []),
    enabled: !!isAuthenticated,
  })
}

/**
 * Public profiles behind a guest's saved ids, for rendering `/favorites` while
 * anonymous.
 *
 * `/app/favorites/enriched` is account-scoped and its extra fields
 * (`lastBookedAt`, `completedBookingsCount`, `canBookAgain`) are by definition
 * empty for someone who has never booked, so there is nothing to reuse. There
 * is also no public "summaries by id" endpoint — `GET /public/masters` filters
 * but does not take an id list — so this fans out to `GET
 * /public/masters/{id}`. Bounded by GUEST_FAVORITES_MAX, cached, and only ever
 * on the favourites page. `allSettled`: a master that was deleted or hidden
 * since it was saved must drop out of the list, not fail the whole page.
 */
export function useGuestFavoriteMasters() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const guestIds = useGuestFavoriteSet()
  const ids = useMemo(() => Array.from(guestIds), [guestIds])

  return useQuery({
    queryKey: [...GUEST_FAVORITES_MASTERS_KEY, ids.join(',')],
    queryFn: async (): Promise<MasterProfile[]> => {
      const settled = await Promise.allSettled(ids.map((id) => mastersApi.getById(id)))
      return settled.flatMap((r) =>
        r.status === 'fulfilled' && r.value.data.data ? [r.value.data.data] : [],
      )
    },
    enabled: !isAuthenticated && ids.length > 0,
    staleTime: 60_000,
  })
}

/* ── toggle ────────────────────────────────────────────────────────────── */

export interface ToggleFavoriteVars {
  masterId: string
  isFavorite: boolean
  source?: string
}

/**
 * One toggle for both audiences. Signed in → the API, with the existing
 * optimistic update / rollback / undo. Anonymous → localStorage, no request.
 * Call sites do not branch on auth; the routing lives here so every favourite
 * surface (card, profile, booking sheet, post-booking prompt) picks up guest
 * support at once and cannot drift.
 */
export function useToggleFavorite() {
  const qc = useQueryClient()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const guestIds = useGuestFavoriteSet()

  // Lets a call site suppress its own "added!" confirmation when the add is
  // going to be refused, without the button having to know what the cap is.
  // Always false for a signed-in user — the account cap is the server's to
  // enforce, and it answers with a 409 the mutation surfaces as an error.
  const guestCapReached = !isAuthenticated && guestIds.size >= GUEST_FAVORITES_MAX

  const mutation = useMutation({
    mutationFn: ({ masterId, isFavorite }: ToggleFavoriteVars) =>
      isFavorite
        ? favoritesApi.remove(masterId)
        : favoritesApi.add(masterId),
    onMutate: async ({ masterId, isFavorite, source }) => {
      hapticTap()

      await qc.cancelQueries({ queryKey: [...FAVORITE_IDS_KEY] })
      const prevIds = qc.getQueryData<Set<string>>([...FAVORITE_IDS_KEY])

      qc.setQueryData<Set<string>>([...FAVORITE_IDS_KEY], (old) => {
        const next = new Set(old)
        if (isFavorite) {
          next.delete(masterId)
        } else {
          next.add(masterId)
        }
        return next
      })

      if (isFavorite) {
        track('favorite_removed', { masterId, source })
      } else {
        track('favorite_added', { masterId, source })
      }

      return { prevIds, isFavorite, masterId }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevIds) {
        qc.setQueryData([...FAVORITE_IDS_KEY], ctx.prevIds)
      }
      toast.error('Не удалось обновить избранное')
    },
    onSettled: () => {
      invalidateFavorites(qc)
    },
    onSuccess: (_data, _vars, ctx) => {
      if (ctx?.isFavorite) {
        toast('Мастер удалён из избранного', {
          action: {
            label: 'Отменить',
            onClick: () => {
              track('favorite_undo_accepted', { masterId: ctx.masterId })
              qc.setQueryData<Set<string>>([...FAVORITE_IDS_KEY], (old) => {
                const next = new Set(old)
                next.add(ctx.masterId)
                return next
              })
              favoritesApi.add(ctx.masterId)
                .then(() => {
                  invalidateFavorites(qc)
                })
                .catch(() => {
                  // Re-add failed: the optimistic setQueryData above already put the master back into
                  // the cache, so reconcile with the server (drop the phantom) and surface the failure
                  // instead of silently desyncing on the next refetch.
                  qc.invalidateQueries({ queryKey: [...FAVORITE_IDS_KEY] })
                  toast.error('Не удалось восстановить')
                })
            },
          },
        })
        track('favorite_undo_shown', { masterId: ctx.masterId })
      }
    },
  })

  const guestMutate = useCallback((vars: ToggleFavoriteVars) => {
    hapticTap()
    const { masterId, isFavorite, source } = vars

    if (isFavorite) {
      removeGuestFavorite(masterId)
      track('favorite_removed', { masterId, source, guest: true })
      return
    }

    if (addGuestFavorite(masterId) === 'full') {
      toast.error(
        `Пока можно сохранить не больше ${GUEST_FAVORITES_MAX} мастеров. Войдите, чтобы перенести избранное в аккаунт.`,
      )
      return
    }
    track('favorite_added', { masterId, source, guest: true })
  }, [])

  return useMemo(
    () =>
      isAuthenticated
        ? { ...mutation, guestCapReached }
        : { ...mutation, mutate: guestMutate, guestCapReached },
    [isAuthenticated, mutation, guestMutate, guestCapReached],
  )
}
