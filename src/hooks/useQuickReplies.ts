'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { quickRepliesApi } from '@/lib/api'

const KEY = ['quick-replies'] as const

/** Master canned chat responses (app defaults + the master's custom ones). */
export function useQuickReplies(enabled: boolean) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => quickRepliesApi.list().then((r) => r.data.data ?? []),
    staleTime: 5 * 60_000,
    enabled,
  })
}

export function useQuickReplyMutations() {
  const qc = useQueryClient()
  const create = useMutation({
    mutationFn: (text: string) => quickRepliesApi.create(text).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => quickRepliesApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  return { create, remove }
}
