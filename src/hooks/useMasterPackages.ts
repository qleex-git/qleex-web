import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { packagesApi } from '@/lib/api'
import { toast } from 'sonner'

export const MASTER_PACKAGES_KEY = ['packages', 'master'] as const

export function useMasterPackages() {
  return useQuery({
    queryKey: MASTER_PACKAGES_KEY,
    queryFn: () => packagesApi.myMasterPackages().then(r => r.data.data ?? []),
  })
}

export function useCreatePackage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { serviceId: string; name: string; description?: string; sessionsTotal: number; price: number; validDays: number }) =>
      packagesApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: MASTER_PACKAGES_KEY }); toast.success('Пакет создан') },
    onError: () => toast.error('Не удалось создать пакет'),
  })
}

export function useUpdatePackage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { serviceId: string; name: string; description?: string; sessionsTotal: number; price: number; validDays: number } }) =>
      packagesApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: MASTER_PACKAGES_KEY }); toast.success('Пакет обновлён') },
    onError: () => toast.error('Не удалось обновить пакет'),
  })
}

export function useDeletePackage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => packagesApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: MASTER_PACKAGES_KEY }); toast.success('Пакет удалён') },
    onError: () => toast.error('Не удалось удалить пакет'),
  })
}
