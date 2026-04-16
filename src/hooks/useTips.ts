'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { bookingsApi } from '@/lib/api'
import { hapticSuccess } from '@/lib/haptics'
import { isAllowedPaymentUrl } from '@/hooks/usePayment'
import { UNREAD_KEY } from '@/hooks/useNotifications'
import type { AxiosError } from 'axios'
import type { ApiResponse } from '@/types/api'

export function useTipMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bookingId, amountRubles, savedPaymentMethodId, deviceId }: {
      bookingId: string; amountRubles: number;
      savedPaymentMethodId?: string; deviceId?: string;
    }) =>
      bookingsApi.tip(bookingId, { amountRubles, savedPaymentMethodId, deviceId }),
    onSuccess: (res) => {
      hapticSuccess()
      qc.invalidateQueries({ queryKey: ['bookings'] })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
      const url = res.data.data?.confirmationUrl
      if (url && isAllowedPaymentUrl(url)) {
        window.location.href = url
      } else if (url) {
        try { console.error('[tips] blocked redirect to disallowed host:', new URL(url).hostname) } catch { /**/ }
        toast.error('Ошибка перенаправления на оплату')
      } else {
        toast.success('Спасибо за чаевые!')
      }
    },
    onError: (err: AxiosError<ApiResponse>) => {
      const msg = err?.response?.data?.message ?? err?.response?.data?.error
      if (msg?.includes('уже отправлены')) toast.error('Чаевые уже отправлены')
      else toast.error('Не удалось отправить чаевые')
    },
  })
}
