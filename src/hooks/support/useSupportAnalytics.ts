import { useQuery } from '@tanstack/react-query'
import { supportAnalyticsApi } from '@/lib/admin-api'

export function useSupportAnalytics(from: string, to: string) {
  return useQuery({
    queryKey: ['support-analytics', from, to],
    queryFn: () => supportAnalyticsApi.getOverview(from, to),
  })
}
