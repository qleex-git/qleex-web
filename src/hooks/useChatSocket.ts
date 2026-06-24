'use client'

import { useEffect, useRef } from 'react'
import { Client, type IMessage } from '@stomp/stompjs'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth'
import { CHAT_INBOX_KEY, CHAT_UNREAD_TOTAL_KEY } from '@/hooks/useChatInbox'
import { useTypingStore, setTypingPublisher } from '@/lib/chat-realtime'

const REALTIME_ENABLED = process.env.NEXT_PUBLIC_CHAT_REALTIME_ENABLED === 'true'

function wsUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
  return base.replace(/^http/, 'ws') + '/ws'
}

/**
 * Real-time chat over STOMP/WebSocket (M4). Mounted once at the app root. Invalidates the
 * react-query caches on each push so the open thread + inbox + nav badge update instantly;
 * polling stays as the fallback whenever the socket is down or the flag is off. The JWT rides
 * in the STOMP CONNECT frame (never a query param); beforeConnect re-reads the latest token so
 * a 15-min expiry + silent refresh just reconnects with a fresh token.
 */
export function useChatSocket() {
  const qc = useQueryClient()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  // Ref to the currently active client — used inside onConnect to detect and discard
  // callbacks from a superseded client (e.g. stale onConnect from an old Client whose
  // async deactivate() fires after the new Client has already connected and set its
  // own typing publisher).
  const clientRef = useRef<InstanceType<typeof Client> | null>(null)

  useEffect(() => {
    if (!REALTIME_ENABLED || !isAuthenticated) return
    if (typeof window === 'undefined') return

    const client = new Client({
      brokerURL: wsUrl(),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      beforeConnect: () => {
        const token = useAuthStore.getState().accessToken
        client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {}
      },
      onConnect: () => {
        // Guard: if this client was superseded (cleanup ran + new effect started)
        // before onConnect fired (possible with @stomp/stompjs v7 async deactivate),
        // discard this stale callback to prevent overwriting the new client's publisher.
        if (clientRef.current !== client) return
        client.subscribe('/user/queue/chat', (frame: IMessage) => {
          try {
            // For a pair-chat (bookingless) thread the backend carries the threadId in `bookingId`
            // (and also as an explicit `threadId`). Either invalidates ['chat', id] which prefix-
            // matches both ['chat', bookingId, 'booking'] and ['chat', threadId, 'thread'].
            const body = JSON.parse(frame.body) as { bookingId?: string; threadId?: string }
            const id = body.bookingId ?? body.threadId
            if (id) qc.invalidateQueries({ queryKey: ['chat', id] })
          } catch { /* ignore malformed frame */ }
          qc.invalidateQueries({ queryKey: CHAT_INBOX_KEY })
        })
        client.subscribe('/user/queue/unread', (frame: IMessage) => {
          try {
            const body = JSON.parse(frame.body) as { count?: number }
            if (typeof body.count === 'number') qc.setQueryData(CHAT_UNREAD_TOTAL_KEY, body.count)
          } catch { /* ignore malformed frame */ }
        })
        client.subscribe('/user/queue/typing', (frame: IMessage) => {
          try {
            const body = JSON.parse(frame.body) as { bookingId?: string }
            if (body.bookingId) useTypingStore.getState().markTyping(body.bookingId)
          } catch { /* ignore malformed frame */ }
        })
        client.subscribe('/user/queue/read', (frame: IMessage) => {
          // The peer read my messages → refresh that thread so the ✓ flips to ✓✓ live.
          // `bookingId` carries the threadId for pair-chat threads (see the chat frame above).
          try {
            const body = JSON.parse(frame.body) as { bookingId?: string; threadId?: string }
            const id = body.bookingId ?? body.threadId
            if (id) qc.invalidateQueries({ queryKey: ['chat', id] })
          } catch { /* ignore malformed frame */ }
        })
        // Outgoing typing bridge for the open ChatSheet.
        setTypingPublisher((bookingId) => {
          if (client.connected) client.publish({ destination: `/app/chat/${bookingId}/typing`, body: '' })
        })
      },
    })

    clientRef.current = client
    client.activate()
    return () => {
      clientRef.current = null
      setTypingPublisher(null)
      void client.deactivate()
    }
  }, [isAuthenticated, qc])
}
