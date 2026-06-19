import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// Capture the Client config + simulate the broker.
let lastConfig: Record<string, unknown> | null = null
const subscriptions: Record<string, (frame: { body: string }) => void> = {}
const activate = vi.fn()
const deactivate = vi.fn()

vi.mock('@stomp/stompjs', () => ({
  Client: class {
    connectHeaders: Record<string, string> = {}
    constructor(cfg: Record<string, unknown>) { lastConfig = cfg }
    activate() {
      activate()
      // Simulate a successful connect so onConnect wires the subscriptions.
      ;(lastConfig?.onConnect as (() => void) | undefined)?.()
    }
    deactivate() { deactivate(); return Promise.resolve() }
    subscribe(dest: string, cb: (f: { body: string }) => void) { subscriptions[dest] = cb; return { id: dest } }
  },
}))

vi.mock('@/stores/auth', () => {
  const state = { isAuthenticated: true, accessToken: 'tok' }
  const useAuthStore = (sel: (s: typeof state) => unknown) => sel(state)
  useAuthStore.getState = () => state
  return { useAuthStore }
})

const qc = new QueryClient()
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('useChatSocket', () => {
  beforeEach(() => {
    lastConfig = null
    activate.mockClear()
    deactivate.mockClear()
    for (const k of Object.keys(subscriptions)) delete subscriptions[k]
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

  it('is a no-op when the realtime flag is off (polling fallback)', async () => {
    vi.stubEnv('NEXT_PUBLIC_CHAT_REALTIME_ENABLED', 'false')
    vi.resetModules()
    const { useChatSocket } = await import('../useChatSocket')
    renderHook(() => useChatSocket(), { wrapper })
    expect(activate).not.toHaveBeenCalled()
  })

  it('activates and invalidates caches on push when the flag is on', async () => {
    vi.stubEnv('NEXT_PUBLIC_CHAT_REALTIME_ENABLED', 'true')
    vi.resetModules()
    const { useChatSocket } = await import('../useChatSocket')
    const invalidate = vi.spyOn(qc, 'invalidateQueries')
    const setData = vi.spyOn(qc, 'setQueryData')

    renderHook(() => useChatSocket(), { wrapper })
    expect(activate).toHaveBeenCalled()

    // A new-message frame invalidates that thread + the inbox.
    subscriptions['/user/queue/chat']?.({ body: JSON.stringify({ bookingId: 'b1' }) })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['chat', 'b1'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['chat', 'inbox'] })

    // An unread frame updates the badge cache directly.
    subscriptions['/user/queue/unread']?.({ body: JSON.stringify({ count: 4 }) })
    expect(setData).toHaveBeenCalledWith(['chat', 'unread-total'], 4)
  })
})
