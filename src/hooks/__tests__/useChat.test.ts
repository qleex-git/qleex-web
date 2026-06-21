import { describe, it, expect } from 'vitest'
import { CHAT_KEY } from '../useChat'

describe('CHAT_KEY', () => {
  // Id-before-kind is load-bearing: booking-side code invalidates by the 2-element prefix
  // ['chat', bookingId]; that only matches ['chat', id, kind]. Don't reorder to ['chat', kind, id].
  it('places the conversation id before the kind', () => {
    expect(CHAT_KEY({ kind: 'booking', bookingId: 'b1' })).toEqual(['chat', 'b1', 'booking'])
    expect(CHAT_KEY({ kind: 'thread', threadId: 't1' })).toEqual(['chat', 't1', 'thread'])
  })

  it('keeps booking and thread conversations under distinct keys', () => {
    expect(CHAT_KEY({ kind: 'booking', bookingId: 'x' })).not.toEqual(
      CHAT_KEY({ kind: 'thread', threadId: 'x' }),
    )
  })
})
