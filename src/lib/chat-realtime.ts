import { create } from 'zustand'

const TYPING_TTL_MS = 4000

interface TypingState {
  /** bookingId → epoch ms until which the peer is considered "typing". */
  typingUntil: Record<string, number>
  markTyping: (bookingId: string) => void
}

/** Incoming typing signals (set by the socket, read by the open ChatSheet). */
export const useTypingStore = create<TypingState>((set) => ({
  typingUntil: {},
  markTyping: (bookingId) =>
    set((s) => ({ typingUntil: { ...s.typingUntil, [bookingId]: Date.now() + TYPING_TTL_MS } })),
}))

// Outgoing publish bridge — the socket sets this when connected; ChatSheet calls it.
let publisher: ((bookingId: string) => void) | null = null
export function setTypingPublisher(fn: ((bookingId: string) => void) | null) {
  publisher = fn
}
export function publishTyping(bookingId: string) {
  publisher?.(bookingId)
}
