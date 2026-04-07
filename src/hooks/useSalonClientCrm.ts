import { useQuery, useInfiniteQuery } from '@tanstack/react-query'
import { salonCrmApi } from '@/lib/api'
import type { ClientSegment, ClientSort, ClientVisit } from '@/types/api'

export const salonCrmKeys = {
  all: ['salon-crm'] as const,
  clients: (params?: Record<string, unknown>) => ['salon-crm', 'clients', params] as const,
  birthdays: (days: number) => ['salon-crm', 'birthdays', days] as const,
  clientVisits: (clientId: string) => ['salon-crm', 'clientVisits', clientId] as const,
}

export function useInfiniteSalonClients(params?: {
  salonMasterId?: string; tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; size?: number
}) {
  const size = params?.size ?? 20
  return useInfiniteQuery({
    queryKey: salonCrmKeys.clients(params as Record<string, unknown>),
    queryFn: async ({ pageParam = 0 }) => {
      const { data } = await salonCrmApi.getClients({ ...params, page: pageParam as number, size })
      return data.data!
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.content || lastPage.content.length < size) return undefined
      return allPages.length
    },
  })
}

export function useSalonBirthdays(days = 7) {
  return useQuery({
    queryKey: salonCrmKeys.birthdays(days),
    queryFn: async () => {
      const { data } = await salonCrmApi.getBirthdays(days)
      return data.data!
    },
  })
}

export function useSalonClientVisits(clientId: string | undefined): { data: ClientVisit[] | undefined; isLoading: boolean } {
  const query = useQuery({
    queryKey: salonCrmKeys.clientVisits(clientId!),
    queryFn: async () => {
      const { data } = await salonCrmApi.getClientVisits(clientId!)
      return data.data!
    },
    enabled: !!clientId,
  })
  return { data: query.data, isLoading: query.isLoading }
}
