import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { intakeApi } from '@/lib/api'
import { toast } from 'sonner'
import type { IntakeQuestion, IntakeAnswer } from '@/types/api'

export function useIntakeForms() {
  return useQuery({
    queryKey: ['intake-forms'],
    queryFn: () => intakeApi.list().then(r => r.data.data),
  })
}

export function useCreateIntakeForm() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { serviceId: string; name: string; questions: IntakeQuestion[] }) =>
      intakeApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['intake-forms'] })
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Анкета создана')
    },
    onError: () => toast.error('Ошибка создания анкеты'),
  })
}

export function useBookingIntakeForm(bookingId: string | null) {
  return useQuery({
    queryKey: ['booking-intake-form', bookingId],
    queryFn: () => intakeApi.getForm(bookingId!).then(r => r.data.data),
    enabled: !!bookingId,
  })
}

export function useSubmitIntakeResponse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bookingId, answers }: { bookingId: string; answers: IntakeAnswer[] }) =>
      intakeApi.submitResponse(bookingId, answers),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Анкета отправлена')
    },
    onError: () => toast.error('Ошибка отправки'),
  })
}
