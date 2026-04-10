import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonServicesApi, type SalonServiceData } from '@/lib/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

const KEY = ['salon', 'services'] as const

export function useSalonServices() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => salonServicesApi.list().then((r) => r.data.data!),
  })
}

export function useCreateSalonService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { title: string; price: number; durationMinutes: number; category?: string; description?: string }) =>
      salonServicesApi.create(data),
    onSuccess: () => { toast.success('Услуга добавлена'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useUpdateSalonService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string } & Parameters<typeof salonServicesApi.update>[1]) => {
      const { id, ...rest } = data
      return salonServicesApi.update(id, rest)
    },
    onSuccess: () => { toast.success('Услуга обновлена'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useDeleteSalonService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => salonServicesApi.delete(id),
    onSuccess: () => { toast.success('Услуга удалена'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}
