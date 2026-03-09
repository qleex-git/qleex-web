import { useQuery } from '@tanstack/react-query'
import { viewerContextApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

export function useViewerContext(masterId: string) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  return useQuery({
    queryKey: ['viewer-context', masterId],
    queryFn: () => viewerContextApi.get(masterId).then((r) => r.data.data ?? null),
    enabled: isAuthenticated && !!masterId,
    staleTime: 60_000,
  })
}
