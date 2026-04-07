import { useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

export function useCreateVariant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ serviceId, data }: { serviceId: string; data: { name: string; price: number; durationMinutes: number } }) =>
      mastersApi.createVariant(serviceId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Вариант добавлен')
    },
    onError: () => toast.error('Не удалось добавить вариант'),
  })
}

export function useUpdateVariant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ serviceId, variantId, data }: { serviceId: string; variantId: string; data: { name: string; price: number; durationMinutes: number } }) =>
      mastersApi.updateVariant(serviceId, variantId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Вариант обновлён')
    },
    onError: () => toast.error('Не удалось обновить вариант'),
  })
}

export function useDeleteVariant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ serviceId, variantId }: { serviceId: string; variantId: string }) =>
      mastersApi.deleteVariant(serviceId, variantId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Вариант удалён')
    },
    onError: () => toast.error('Не удалось удалить вариант'),
  })
}
