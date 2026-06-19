'use client'

import { useChatSocket } from '@/hooks/useChatSocket'

/** Headless single mount-point for the chat WebSocket (inside QueryClientProvider). */
export function ChatRealtimeMount() {
  useChatSocket()
  return null
}
