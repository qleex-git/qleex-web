import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'

export function useTeamMessages(enabled = true) {
  return useQuery({
    queryKey: ['team-chat', 'messages'],
    queryFn: () => salonsApi.getTeamMessages().then(r => r.data.data),
    refetchInterval: enabled ? 5000 : false,
    // F119: explicit false — `refetchInterval` already polls; window-focus
    // refetch on top of that doubles network calls without value.
    refetchOnWindowFocus: false,
    enabled,
  })
}

export function useSendTeamMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { message: string; bookingRefId?: string; quickAction?: string }) =>
      salonsApi.sendTeamMessage(data).then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-chat'] })
    },
  })
}

export function useTeamUnreadCount(enabled = true) {
  return useQuery({
    queryKey: ['team-chat', 'unread'],
    queryFn: () => salonsApi.getTeamUnread().then(r => r.data.data),
    refetchInterval: enabled ? 10000 : false,
    refetchOnWindowFocus: false,
    enabled,
  })
}
