'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { bookingsApi } from '@/lib/api'
import { hapticSuccess } from '@/lib/haptics'
import { UNREAD_KEY } from '@/hooks/useNotifications'
import type { AxiosError } from 'axios'
import type { ApiResponse } from '@/types/api'

export function useTipMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bookingId, amountRubles }: { bookingId: string; amountRubles: number }) =>
      bookingsApi.tip(bookingId, { amountRubles }),
    onSuccess: (res) => {
      hapticSuccess()
      qc.invalidateQueries({ queryKey: ['bookings'] })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
      const url = res.data.data?.confirmationUrl
      if (url) {
        window.location.href = url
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
