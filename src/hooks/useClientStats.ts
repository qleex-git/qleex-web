'use client'

import { useQuery } from '@tanstack/react-query'
import { authApi } from '@/lib/api'

export function useClientStats() {
  return useQuery({
    queryKey: ['client-stats'],
    queryFn: () => authApi.getMyStats(),
  })
}
