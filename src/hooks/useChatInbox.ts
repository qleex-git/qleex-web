'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { chatApi } from '@/lib/api'
import type { ChatInboxPage } from '@/types/api'

export const CHAT_INBOX_KEY = ['chat', 'inbox'] as const
export const CHAT_UNREAD_TOTAL_KEY = ['chat', 'unread-total'] as const

const PAGE_SIZE = 30

export type InboxFilter = 'all' | 'unread' | 'archived'

/**
 * Paginated conversation list. Polls every 30s as the baseline; the WebSocket invalidates
 * this key when realtime is on and polling becomes a fallback. `q`/`filter` are part of the
 * query key so changing them refetches a fresh first page.
 */
export function useChatInbox(opts?: { q?: string; filter?: InboxFilter; enabled?: boolean }) {
  const q = opts?.q?.trim() || undefined
  const filter = opts?.filter ?? 'all'
  return useInfiniteQuery({
    queryKey: [...CHAT_INBOX_KEY, { q, filter }] as const,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const res = await chatApi.threads({ page: pageParam, size: PAGE_SIZE, q, filter })
      return (res.data.data ?? { rows: [], hasMore: false }) as ChatInboxPage
    },
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length : undefined),
    refetchInterval: (opts?.enabled ?? true) ? 30_000 : false,
    refetchOnWindowFocus: true,
    enabled: opts?.enabled ?? true,
  })
}

/** Aggregate unread count across all conversations — drives the nav badge. */
export function useChatUnreadTotal(enabled = true) {
  return useQuery({
    queryKey: CHAT_UNREAD_TOTAL_KEY,
    queryFn: () => chatApi.unreadTotal().then((r) => r.data.data?.count ?? 0),
    refetchInterval: enabled ? 60_000 : false,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
    enabled,
  })
}
