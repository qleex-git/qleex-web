import { useQuery } from '@tanstack/react-query'
import { demandApi } from '@/lib/api'

/** Tier 2 #10 «Demand heatmap». Gated by NEXT_PUBLIC_DEMAND_ENABLED (FE) + app.demand.enabled (BE 404). */
export function useDemandHeatmap(windowDays = 90, enabled = true) {
  return useQuery({
    queryKey: ['master', 'demand', windowDays],
    queryFn: () => demandApi.getHeatmap(windowDays).then((r) => r.data.data),
    staleTime: 10 * 60 * 1000, // demand patterns shift slowly
    enabled,
  })
}
