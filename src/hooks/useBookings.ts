import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { bookingsApi } from '@/lib/api'
import { toast } from 'sonner'

export function useBookings(enabled = true) {
  return useQuery({
    queryKey: ['bookings'],
    queryFn: () => bookingsApi.list().then((r) => r.data.data ?? []),
    enabled,
  })
}

export function useCancelBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      bookingsApi.cancel(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Запись отменена')
    },
    onError: () => toast.error('Не удалось отменить запись'),
  })
}

export function useCreateBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: bookingsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Запись создана!')
    },
    onError: () => toast.error('Не удалось создать запись'),
  })
}

export function useConfirmBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => bookingsApi.confirm(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Запись подтверждена')
    },
    onError: () => toast.error('Ошибка подтверждения'),
  })
}

export function useCompleteBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => bookingsApi.complete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Запись завершена')
    },
    onError: () => toast.error('Ошибка'),
  })
}

export function useNoShow() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => bookingsApi.noShow(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Отмечена неявка')
    },
    onError: () => toast.error('Ошибка'),
  })
}
