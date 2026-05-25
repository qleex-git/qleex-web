'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api/helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Session row as returned by `GET /api/v1/app/me/sessions`. Mirrors the backend
 * `SessionDto` (Jackson strips the `is` prefix from boolean property names, so
 * `isCurrent` arrives over the wire as `current`).
 */
export interface SessionDto {
  id: string
  sessionId: string
  userAgent: string | null
  ipPrefix: string | null
  lastUsedAt: string | null
  createdAt: string
  current: boolean
}

const SESSIONS_KEY = ['me', 'sessions'] as const

/**
 * Load the current user's active sessions. Suspends only on the first mount —
 * subsequent dismissals / revokes update the cache optimistically.
 */
export function useSessions(enabled = true) {
  return useQuery({
    queryKey: SESSIONS_KEY,
    enabled,
    queryFn: async () => {
      const res = await api.get<ApiResponse<SessionDto[]>>('/app/me/sessions')
      return res.data.data ?? []
    },
  })
}

/**
 * Revoke a single session by row-id. The backend rejects revoking the
 * *current* session (those go through `/logout` instead) — the UI should
 * disable the button for `current: true` rows to avoid the round-trip.
 *
 * Optimistic apply on `onMutate`, rollback on error, re-fetch on settle so
 * the cache always converges with server truth.
 */
export function useRevokeSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (sessionRowId: string) => {
      await api.delete(`/app/me/sessions/${sessionRowId}`)
      return sessionRowId
    },
    onMutate: async (sessionRowId) => {
      await qc.cancelQueries({ queryKey: SESSIONS_KEY })
      const prev = qc.getQueryData<SessionDto[]>(SESSIONS_KEY)
      if (prev) qc.setQueryData(SESSIONS_KEY, prev.filter((s) => s.id !== sessionRowId))
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(SESSIONS_KEY, ctx.prev)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}

/**
 * Revoke every session except the current one. Returns the deleted count
 * so the caller can show a toast («Завершено 3 сеанса»).
 */
export function useRevokeOtherSessions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<number> => {
      const res = await api.post<ApiResponse<{ revokedCount: number }>>(
        '/app/me/sessions/revoke-other',
      )
      return res.data.data?.revokedCount ?? 0
    },
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: SESSIONS_KEY })
      const prev = qc.getQueryData<SessionDto[]>(SESSIONS_KEY)
      if (prev) qc.setQueryData(SESSIONS_KEY, prev.filter((s) => s.current))
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(SESSIONS_KEY, ctx.prev)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}
