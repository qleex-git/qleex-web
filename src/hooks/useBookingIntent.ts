import { useRef, useCallback } from 'react'
import { bookingIntentsApi } from '@/lib/api'

export function useBookingIntent() {
  const intentId = useRef<string | null>(null)
  const lastChoice = useRef<string>('')

  const trackIntent = useCallback((data: {
    masterId: string; serviceId: string; variantId?: string; desiredStart: string
  }) => {
    const key = `${data.masterId}:${data.serviceId}:${data.variantId ?? ''}:${data.desiredStart}`
    if (key === lastChoice.current) return
    lastChoice.current = key
    bookingIntentsApi.create(data)
      .then(r => { intentId.current = r.data?.data?.id ?? null })
      .catch(() => {})
  }, [])

  const dismissIntent = useCallback(() => {
    if (intentId.current) {
      bookingIntentsApi.dismiss(intentId.current).catch(() => {})
      intentId.current = null
      lastChoice.current = ''
    }
  }, [])

  const clearRef = useCallback(() => {
    intentId.current = null
    lastChoice.current = ''
  }, [])

  return { trackIntent, dismissIntent, clearRef }
}
