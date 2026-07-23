import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonResourcesApi, type SalonResourceKind } from '@/lib/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

export const SALON_RESOURCES_KEY = ['salon', 'resources'] as const

export function useSalonResources(enabled = true) {
  return useQuery({
    queryKey: SALON_RESOURCES_KEY,
    queryFn: () => salonResourcesApi.list().then((r) => r.data.data ?? []),
    enabled,
  })
}

export function useCreateSalonResource() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; kind: SalonResourceKind }) =>
      salonResourcesApi.create(data),
    onSuccess: () => { toast.success('Ресурс добавлен'); qc.invalidateQueries({ queryKey: SALON_RESOURCES_KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useUpdateSalonResource() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; name?: string; kind?: SalonResourceKind; active?: boolean }) => {
      const { id, ...rest } = data
      return salonResourcesApi.update(id, rest)
    },
    onSuccess: () => { toast.success('Ресурс обновлён'); qc.invalidateQueries({ queryKey: SALON_RESOURCES_KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useDeleteSalonResource() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => salonResourcesApi.delete(id),
    onSuccess: () => { toast.success('Ресурс удалён'); qc.invalidateQueries({ queryKey: SALON_RESOURCES_KEY }) },
    onError: (err) => handleMutationError(err),
  })
}
