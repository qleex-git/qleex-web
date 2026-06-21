'use client'

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { chatApi } from '@/lib/api'
import type { ChatMessage, ChatMessagesResponse } from '@/types/api'
import { toast } from 'sonner'

/**
 * Where a chat lives. A booking chat is addressed by bookingId; a relationship
 * (pair-chat) thread by threadId. Passing a bare string is shorthand for a booking
 * address, so every existing `useChat(bookingId, enabled)` call keeps working.
 */
export type ChatAddress =
  | { kind: 'booking'; bookingId: string }
  | { kind: 'thread'; threadId: string }

function normalizeAddress(a: string | ChatAddress): ChatAddress {
  return typeof a === 'string' ? { kind: 'booking', bookingId: a } : a
}
function addressId(a: ChatAddress): string {
  return a.kind === 'booking' ? a.bookingId : a.threadId
}

/**
 * Query key for a chat conversation. Id-BEFORE-kind on purpose: a 2-element prefix
 * `['chat', <id>]` then invalidates a conversation regardless of kind, so every existing
 * booking-side `invalidateQueries(['chat', bookingId])` keeps working unchanged.
 */
export const CHAT_KEY = (a: ChatAddress) => ['chat', addressId(a), a.kind] as const
const BOOKINGS_KEY = ['bookings'] as const

interface Attachment {
  attachmentObjectKey: string
  attachmentContentType: string
  attachmentWidth: number
  attachmentHeight: number
}

interface PendingMessage {
  tempId: string
  addrId: string
  message: string
  status: 'pending' | 'failed'
  attachment?: Attachment
}

export function useChat(address: string | ChatAddress, enabled: boolean) {
  // Address + its id. Memoized on `address` so the React Compiler can preserve the surrounding
  // manual memoization; effects key off the stable `addrId` string.
  const addr = useMemo(() => normalizeAddress(address), [address])
  const addrId = addressId(addr)
  const qc = useQueryClient()
  const [pendingMessages, setPendingMessages] = useState<PendingMessage[]>([])
  // Latest pending list for retry() to read without closing over it (keeps retry's deps stable
  // so the React Compiler can preserve its memoization).
  const pendingRef = useRef<PendingMessage[]>(pendingMessages)
  useEffect(() => { pendingRef.current = pendingMessages }, [pendingMessages])
  const lastMessageIdRef = useRef<string | null>(null)
  const initialLoadDone = useRef(false)
  // Accumulated full message list across incremental polls
  const accumulatedMessagesRef = useRef<ChatMessage[]>([])

  // Reset incremental cursor and accumulated list on address change AND on unmount.
  // Without the cleanup, an in-flight queryFn that resolves after unmount could leave
  // the module-level refs in a stale state for the next mount of the same thread.
  useEffect(() => {
    initialLoadDone.current = false
    lastMessageIdRef.current = null
    accumulatedMessagesRef.current = []
    return () => {
      initialLoadDone.current = false
      lastMessageIdRef.current = null
      accumulatedMessagesRef.current = []
    }
  }, [addrId])

  const { data, isLoading, refetch } = useQuery({
    queryKey: CHAT_KEY(addr),
    queryFn: async () => {
      const afterMessageId = initialLoadDone.current ? lastMessageIdRef.current : undefined
      const params = { afterMessageId: afterMessageId ?? undefined, limit: 50 }
      const res = addr.kind === 'booking'
        ? await chatApi.list(addr.bookingId, params)
        : await chatApi.listByThread(addr.threadId, params)
      const response = res.data.data as ChatMessagesResponse | undefined
      if (!response) return null

      if (!initialLoadDone.current) {
        // Full initial load — replace accumulated list
        initialLoadDone.current = true
        accumulatedMessagesRef.current = response.messages ?? []
      } else {
        // Incremental poll — append only new messages (deduplicate by id)
        const existingIds = new Set(accumulatedMessagesRef.current.map((m) => m.id))
        const newMessages = (response.messages ?? []).filter((m) => !existingIds.has(m.id))
        if (newMessages.length > 0) {
          accumulatedMessagesRef.current = [...accumulatedMessagesRef.current, ...newMessages]
        }
      }

      return { ...response, messages: accumulatedMessagesRef.current }
    },
    enabled,
    refetchInterval: enabled ? 5000 : false,
  })

  // Track last message id for cursor
  useEffect(() => {
    if (data?.messages?.length) {
      // Wave 11a — `data.messages.length` truthy ensures [length-1] is defined.
      lastMessageIdRef.current = data.messages[data.messages.length - 1]!.id
    }
  }, [data?.messages])

  const sendMutation = useMutation({
    mutationFn: async ({ message, clientMessageId, attachment }: {
      message: string; clientMessageId: string; attachment?: Attachment
    }) => {
      const body = { message, clientMessageId, ...attachment }
      const res = addr.kind === 'booking'
        ? await chatApi.send(addr.bookingId, body)
        : await chatApi.sendByThread(addr.threadId, body)
      return res.data.data as ChatMessage
    },
    onMutate: ({ message, clientMessageId, attachment }) => {
      setPendingMessages((prev) => [
        ...prev,
        { tempId: clientMessageId, addrId, message: message || (attachment ? '📷 Фото' : ''), status: 'pending', attachment },
      ])
    },
    onSuccess: () => {
      // Don't drop the optimistic row here — that leaves a gap until the refetch lands. It's
      // hidden by the derived `displayedPending` below once the persisted message (echoing
      // clientMessageId) appears, so there's no flicker.
      qc.invalidateQueries({ queryKey: CHAT_KEY(addr) })
    },
    onError: (_err, { clientMessageId }) => {
      setPendingMessages((prev) =>
        prev.map((m) => (m.tempId === clientMessageId ? { ...m, status: 'failed' as const } : m)),
      )
      toast.error('Не удалось отправить сообщение')
    },
  })

  // Derive the pending rows to render: only this booking's, and only those not yet echoed by
  // a persisted message (matched on clientMessageId). Derivation (not setState-in-effect) keeps
  // it flicker-free and prevents pending rows leaking across bookings.
  const echoedIds = useMemo(
    () => new Set((data?.messages ?? []).map((m) => m.clientMessageId).filter((id): id is string => !!id)),
    [data?.messages],
  )
  const displayedPending = useMemo(
    () => pendingMessages.filter((m) => m.addrId === addrId && !echoedIds.has(m.tempId)),
    [pendingMessages, addrId, echoedIds],
  )

  const sendMutate = sendMutation.mutate
  const send = useCallback(
    (message: string) => {
      const clientMessageId = crypto.randomUUID()
      sendMutate({ message, clientMessageId })
    },
    [sendMutate],
  )

  const sendImage = useCallback(
    (attachment: { attachmentObjectKey: string; attachmentContentType: string; attachmentWidth: number; attachmentHeight: number }) => {
      const clientMessageId = crypto.randomUUID()
      sendMutate({ message: '', clientMessageId, attachment })
    },
    [sendMutate],
  )

  const retry = useCallback(
    (tempId: string) => {
      const msg = pendingRef.current.find((m) => m.tempId === tempId)
      if (!msg) return
      setPendingMessages((prev) => prev.filter((m) => m.tempId !== tempId))
      if (msg.attachment) sendImage(msg.attachment) // re-send the photo, not the "📷 Фото" placeholder
      else send(msg.message)
    },
    [send, sendImage],
  )

  const markReadMutation = useMutation({
    mutationFn: () => addr.kind === 'booking' ? chatApi.markRead(addr.bookingId) : chatApi.markReadByThread(addr.threadId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
    },
  })

  const markReadMutate = markReadMutation.mutate
  const markRead = useCallback(() => {
    markReadMutate()
  }, [markReadMutate])

  return {
    messages: data?.messages ?? [],
    threadInfo: data?.threadInfo ?? null,
    pendingMessages: displayedPending,
    send,
    sendImage,
    markRead,
    retry,
    isLoading,
    refetch,
  }
}
