'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { masterCredentialsApi } from '@/lib/api'
import type {
  CreateMasterCredential,
  UpdateMasterCredential,
} from '@/lib/api'
import type { MasterCredentialDto } from '@/types/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

export const MASTER_CREDENTIALS_KEY = ['master', 'credentials'] as const

/**
 * Owner-side «Документы» CRUD. Mirrors the portfolio management flow: the image
 * is uploaded via `useUpload` first, then `create` persists `url` + `storageKey`
 * alongside the metadata. Reorder is optimistic (instant re-sort, rolls back on
 * error). The public trust block reads the dedicated public endpoint, not this
 * cache, so it is not invalidated here.
 */
export function useMasterCredentials() {
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: MASTER_CREDENTIALS_KEY,
    queryFn: () => masterCredentialsApi.list().then((r) => r.data.data ?? []),
    staleTime: 30_000,
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: MASTER_CREDENTIALS_KEY })

  const create = useMutation({
    mutationFn: (data: CreateMasterCredential) =>
      masterCredentialsApi.create(data).then((r) => r.data.data),
    onSuccess: () => {
      invalidate()
      toast.success('Документ добавлен')
    },
    onError: (err) => handleMutationError(err),
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMasterCredential }) =>
      masterCredentialsApi.update(id, data).then((r) => r.data.data),
    onSuccess: () => {
      invalidate()
      toast.success('Изменения сохранены')
    },
    onError: (err) => handleMutationError(err),
  })

  const remove = useMutation({
    mutationFn: (id: string) => masterCredentialsApi.remove(id),
    onSuccess: () => {
      invalidate()
      toast.success('Документ удалён')
    },
    onError: (err) => handleMutationError(err),
  })

  const reorder = useMutation({
    mutationFn: (ids: string[]) => masterCredentialsApi.reorder(ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: MASTER_CREDENTIALS_KEY })
      const prev = qc.getQueryData<MasterCredentialDto[]>(MASTER_CREDENTIALS_KEY)
      qc.setQueryData<MasterCredentialDto[] | undefined>(MASTER_CREDENTIALS_KEY, (old) => {
        if (!old) return old
        const map = new Map(old.map((c) => [c.id, c]))
        // Cache drift (a concurrent delete) → skip the optimistic flip; onSettled
        // re-fetches the truth anyway.
        if (!ids.every((id) => map.has(id))) return old
        return ids.map((id, i) => ({ ...map.get(id)!, sortOrder: i }))
      })
      return { prev }
    },
    onError: (_e: unknown, _ids: string[], ctx: { prev?: MasterCredentialDto[] } | undefined) => {
      if (ctx?.prev) qc.setQueryData(MASTER_CREDENTIALS_KEY, ctx.prev)
      toast.error('Не удалось изменить порядок')
    },
    onSettled: () => invalidate(),
  })

  return {
    credentials: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    create,
    update,
    remove,
    reorder,
  }
}
