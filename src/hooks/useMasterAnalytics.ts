import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

// Analytics aggregate over a date range — expensive server-side and not real-time. Keep results
// fresh for 5 min so alt-tabbing back doesn't fire a burst of redundant refetches (refetchOnWindowFocus).
const ANALYTICS_STALE_MS = 5 * 60_000

export function useMasterDashboard(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-dashboard', from, to],
    queryFn: () => mastersApi.getAnalyticsDashboard(from, to),
    staleTime: ANALYTICS_STALE_MS,
  })
}

export function useMasterServiceBreakdown(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-services', from, to],
    queryFn: () => mastersApi.getAnalyticsServices(from, to),
    staleTime: ANALYTICS_STALE_MS,
  })
}

export function useMasterPeakTimes(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-peak-times', from, to],
    queryFn: () => mastersApi.getAnalyticsPeakTimes(from, to),
    staleTime: ANALYTICS_STALE_MS,
  })
}

/** Occupancy / загрузка KPI (booked vs available time) — Фаза 7. */
export function useMasterOccupancy(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-occupancy', from, to],
    queryFn: () => mastersApi.getMasterOccupancy(from, to),
    staleTime: ANALYTICS_STALE_MS,
  })
}
