import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from '@/lib/api'
import type { UpdateNotificationPreferences } from '@/types/api'

export const PREFS_KEY = ['notification-preferences'] as const

export function useNotificationPreferences() {
  return useQuery({
    queryKey: PREFS_KEY,
    queryFn: () => notificationsApi.getPreferences().then((r) => r.data.data!),
  })
}

export function useUpdateNotificationPreferences() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdateNotificationPreferences) =>
      notificationsApi.updatePreferences(data).then((r) => r.data.data!),
    onSuccess: (data) => {
      qc.setQueryData(PREFS_KEY, data)
    },
  })
}
