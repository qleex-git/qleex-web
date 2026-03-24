'use client'
import { useQuery } from '@tanstack/react-query'
import { citiesApi } from '@/lib/api'
import type { CityDto } from '@/lib/api'

export type { CityDto }

export function useCities() {
  return useQuery({
    queryKey: ['cities'],
    queryFn: () => citiesApi.list().then((r) => r.data.data ?? []),
    staleTime: 24 * 60 * 60 * 1000, // 24h — cities don't change often
  })
}
