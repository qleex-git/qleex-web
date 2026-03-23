import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

export function useMasterDashboard(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-dashboard', from, to],
    queryFn: () => mastersApi.getAnalyticsDashboard(from, to),
  })
}

export function useMasterServiceBreakdown(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-services', from, to],
    queryFn: () => mastersApi.getAnalyticsServices(from, to),
  })
}

export function useMasterPeakTimes(from: string, to: string) {
  return useQuery({
    queryKey: ['master-analytics-peak-times', from, to],
    queryFn: () => mastersApi.getAnalyticsPeakTimes(from, to),
  })
}
