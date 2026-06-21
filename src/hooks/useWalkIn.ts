import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { toast } from 'sonner'
import { bookingsApi, crmApi } from '@/lib/api'
import type { ClientLookup } from '@/lib/api/misc'
import { BOOKINGS_KEY } from '@/hooks/useBookings'
import { CALENDAR_KEY } from '@/hooks/useCalendarBookings'
import { hapticSuccess } from '@/lib/haptics'

function isConflict(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 409
}

/** Create a walk-in booking (master logs a physically-present client). */
export function useWalkInBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: bookingsApi.walkIn,
    onSuccess: () => {
      hapticSuccess()
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: ['crm'] }) // a new phone-stub may appear in the client list
      toast.success('Запись создана')
    },
    onError: (err) => {
      toast.error(isConflict(err) ? 'Это время уже занято. Выберите другое' : 'Не удалось создать запись')
    },
  })
}

/**
 * Walk-in dup-detection by phone. Returns the matching client (scoped to this master) or null.
 * Only fires once the number has enough digits to be a plausible RU phone; the caller should
 * debounce the input. 429s (rate-limit) are swallowed to a silent null — the form still works.
 */
export function useClientLookup(phone: string | null | undefined) {
  const digits = (phone ?? '').replace(/\D/g, '')
  const enabled = digits.length >= 10
  return useQuery<ClientLookup | null>({
    queryKey: ['crm', 'lookup', digits],
    // Address from `digits` (queryKey identity), not the raw prop, and hard-guard the
    // null case so a stray manual refetch can't dereference a null phone.
    queryFn: () => {
      if (!enabled) return Promise.resolve(null)
      return crmApi.lookupByPhone(digits).then((r) => r.data.data ?? null).catch((err) => {
        if (axios.isAxiosError(err) && (err.response?.status === 429 || err.response?.status === 400)) return null
        throw err
      })
    },
    enabled,
    staleTime: 60_000,
    retry: false,
  })
}
