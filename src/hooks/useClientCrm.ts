import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { crmApi } from '@/lib/api'
import { CALENDAR_KEY } from '@/hooks/useCalendarBookings'
import type { ClientSegment, ClientSort } from '@/types/api'

// ─── Query Keys ─────────────────────────────────────────────────────────────

export const crmKeys = {
  all: ['crm'] as const,
  clients: (params?: { tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort }) =>
    ['crm', 'clients', params] as const,
  birthdays: (days: number) => ['crm', 'birthdays', days] as const,
  clientNote: (clientId: string) => ['crm', 'clientNote', clientId] as const,
  clientVisits: (clientId: string) => ['crm', 'clientVisits', clientId] as const,
  clientReliability: (clientId: string) => ['crm', 'clientReliability', clientId] as const,
  blockedClients: () => ['crm', 'blockedClients'] as const,
  tags: () => ['crm', 'tags'] as const,
}

// ─── Client List ─────────────────────────────────────────────────────────────

export function useClients(params?: {
  tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; page?: number; size?: number
}) {
  return useQuery({
    queryKey: crmKeys.clients(params),
    queryFn: async () => {
      const { data } = await crmApi.getClients(params)
      return data.data!
    },
  })
}

export function useInfiniteClients(params?: {
  tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; size?: number
}) {
  return useInfiniteQuery({
    queryKey: [...crmKeys.clients(params), 'infinite'] as const,
    queryFn: async ({ pageParam }) => {
      const { data } = await crmApi.getClients({ ...params, page: pageParam, size: params?.size ?? 20 })
      return data.data!
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.number < lastPage.totalPages - 1 ? lastPage.number + 1 : undefined,
  })
}

// ─── Birthdays ───────────────────────────────────────────────────────────────

export function useBirthdays(days = 7) {
  return useQuery({
    queryKey: crmKeys.birthdays(days),
    queryFn: async () => {
      const { data } = await crmApi.getBirthdays(days)
      return data.data!
    },
  })
}

// ─── Client Note ─────────────────────────────────────────────────────────────

export function useClientNote(clientId: string | undefined) {
  return useQuery({
    queryKey: crmKeys.clientNote(clientId!),
    queryFn: async () => {
      const { data } = await crmApi.getClientNote(clientId!)
      return data.data ?? null
    },
    enabled: !!clientId,
  })
}

// ─── Client reliability (feature #1 «Депозит по риску») ───────────────────────

/**
 * Lazy no-show reliability signal for the CRM client card. Returns null when the deposit-risk
 * feature is off (BE-gated) or the client isn't one of this master's — so the badge auto-hides
 * with no separate FE flag. `enabled` lets the card fetch only while it's open.
 */
export function useClientReliability(clientId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: crmKeys.clientReliability(clientId!),
    queryFn: async () => {
      const { data } = await crmApi.getClientReliability(clientId!)
      return data.data ?? null
    },
    enabled: !!clientId && enabled,
  })
}

// ─── Client blocklist («Чёрный список») ───────────────────────────────────────

/**
 * The master's blocked-client list — clients refused ONLINE self-booking. There is no per-client
 * "is blocked" endpoint, so the card cross-references this list by clientId. `enabled` lets the card
 * fetch only while it's open (mirrors useClientReliability). Blocking never affects walk-ins.
 */
export function useBlockedClients(enabled = true) {
  return useQuery({
    queryKey: crmKeys.blockedClients(),
    queryFn: async () => {
      const { data } = await crmApi.getBlockedClients()
      return data.data ?? []
    },
    enabled,
  })
}

export function useBlockClient() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clientId, reason }: { clientId: string; reason?: string | null }) =>
      crmApi.blockClient(clientId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crmKeys.blockedClients() })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useUnblockClient() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (clientId: string) => crmApi.unblockClient(clientId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crmKeys.blockedClients() })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useUpsertClientNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clientId, data }: {
      clientId: string; data: Parameters<typeof crmApi.upsertClientNote>[1]
    }) => crmApi.upsertClientNote(clientId, data),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: crmKeys.clientNote(clientId) })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useDeleteClientNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (clientId: string) => crmApi.deleteClientNote(clientId),
    onSuccess: (_, clientId) => {
      qc.invalidateQueries({ queryKey: crmKeys.clientNote(clientId) })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

// ─── Tags ────────────────────────────────────────────────────────────────────

export function useTags() {
  return useQuery({
    queryKey: crmKeys.tags(),
    queryFn: async () => {
      const { data } = await crmApi.getTags()
      return data.data!
    },
  })
}

export function useCreateTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; color?: string }) => crmApi.createTag(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crmKeys.tags() })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useUpdateTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ tagId, data }: { tagId: string; data: { name?: string; color?: string } }) =>
      crmApi.updateTag(tagId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crmKeys.tags() })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useDeleteTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (tagId: string) => crmApi.deleteTag(tagId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crmKeys.tags() })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useAssignTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clientId, tagId }: { clientId: string; tagId: string }) =>
      crmApi.assignTag(clientId, tagId),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: crmKeys.clientNote(clientId) })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

export function useRemoveTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clientId, tagId }: { clientId: string; tagId: string }) =>
      crmApi.removeTag(clientId, tagId),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: crmKeys.clientNote(clientId) })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
  })
}

// ─── Booking Note ────────────────────────────────────────────────────────────

export function useUpdateBookingNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bookingId, note }: { bookingId: string; note: string | null }) =>
      crmApi.updateBookingNote(bookingId, { note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      // masterNote is embedded in the calendar Booking DTO too — without this the calendar tile /
      // re-opened detail sheet keeps showing the old note until the 60s refetch.
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
    },
  })
}

// ─── Client Visits ──────────────────────────────────────────────────────────

export function useClientVisits(clientId: string | undefined) {
  return useQuery({
    queryKey: crmKeys.clientVisits(clientId!),
    queryFn: async () => {
      const { data } = await crmApi.getClientVisits(clientId!)
      return data.data!
    },
    enabled: !!clientId,
  })
}
