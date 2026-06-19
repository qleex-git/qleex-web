'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { chatApi } from '@/lib/api'
import type { ChatInboxPage } from '@/types/api'

export const CHAT_INBOX_KEY = ['chat', 'inbox'] as const
export const CHAT_UNREAD_TOTAL_KEY = ['chat', 'unread-total'] as const

const PAGE_SIZE = 30

/**
 * Paginated conversation list. Polls every 30s as the baseline; once the WebSocket
 * lands (M4) the socket invalidates this key and polling becomes a fallback.
 */
export function useChatInbox(enabled = true) {
  return useInfiniteQuery({
    queryKey: CHAT_INBOX_KEY,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const res = await chatApi.threads({ page: pageParam, size: PAGE_SIZE })
      return (res.data.data ?? { rows: [], hasMore: false }) as ChatInboxPage
    },
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length : undefined),
    refetchInterval: enabled ? 30_000 : false,
    refetchOnWindowFocus: true,
    enabled,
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
