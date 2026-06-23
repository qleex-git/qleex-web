import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { isWaitlistEnabled } from '@/lib/features'
import type { MasterWaitlistEntry } from '@/types/api'

/**
 * T2.1 — the master's own waitlist queue for one day (ACTIVE + OFFERED, FIFO position). Powers both
 * the «Очередь (N)» header badge and the queue sheet (shared query key → React Query dedupes the GET).
 *
 * Pass `null` to disable the fetch (e.g. salon owners, or while the flag is off / no date selected).
 * Gated on `isWaitlistEnabled()` so a dark-launched build never calls the endpoint.
 */
export function useMasterWaitlist(date: string | null) {
  return useQuery<MasterWaitlistEntry[]>({
    queryKey: ['master-waitlist', date],
    queryFn: () => mastersApi.getWaitlistForDate(date as string).then((r) => r.data.data ?? []),
    enabled: isWaitlistEnabled() && !!date,
    staleTime: 30_000,
  })
}
