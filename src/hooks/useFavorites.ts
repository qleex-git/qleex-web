import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { favoritesApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { hapticTap } from '@/lib/haptics'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'

export const FAVORITE_IDS_KEY = ['favorite-ids'] as const
export const FAVORITES_KEY = ['favorites'] as const
export const FAVORITES_ENRICHED_KEY = ['favorites-enriched'] as const

export function useFavoriteIds() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  return useQuery({
    queryKey: [...FAVORITE_IDS_KEY],
    queryFn: () => favoritesApi.ids().then((r) => new Set(r.data.data ?? [])),
    enabled: !!isAuthenticated,
    staleTime: 60_000,
  })
}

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

export function useToggleFavorite() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({ masterId, isFavorite }: { masterId: string; isFavorite: boolean; source?: string }) =>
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
      qc.invalidateQueries({ queryKey: [...FAVORITE_IDS_KEY] })
      qc.invalidateQueries({ queryKey: [...FAVORITES_KEY] })
      qc.invalidateQueries({ queryKey: [...FAVORITES_ENRICHED_KEY] })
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
                  qc.invalidateQueries({ queryKey: [...FAVORITE_IDS_KEY] })
                  qc.invalidateQueries({ queryKey: [...FAVORITES_KEY] })
                  qc.invalidateQueries({ queryKey: [...FAVORITES_ENRICHED_KEY] })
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
}
