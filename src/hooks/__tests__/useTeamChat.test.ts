import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  salonsApi: {
    getTeamMessages: vi.fn(),
    sendTeamMessage: vi.fn(),
    getTeamUnread: vi.fn(),
  },
}))

import { useTeamMessages, useSendTeamMessage, useTeamUnreadCount } from '../useTeamChat'
import { salonsApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useTeamMessages', () => {
  it('fetches messages when enabled', async () => {
    vi.mocked(salonsApi.getTeamMessages).mockResolvedValue(mkResp([{ id: 'm1', message: 'hi' }]))
    const { result } = renderHook(() => useTeamMessages(true), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
  })

  it('disabled when enabled=false', () => {
    const { result } = renderHook(() => useTeamMessages(false), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useSendTeamMessage', () => {
  it('sends message and invalidates team-chat', async () => {
    vi.mocked(salonsApi.sendTeamMessage).mockResolvedValue(mkResp({ id: 'm2' }))
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')

    const { result } = renderHook(() => useSendTeamMessage(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ message: 'hello' })
    })

    expect(salonsApi.sendTeamMessage).toHaveBeenCalledWith({ message: 'hello' })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['team-chat'] })
  })
})

describe('useTeamUnreadCount', () => {
  it('fetches unread count', async () => {
    vi.mocked(salonsApi.getTeamUnread).mockResolvedValue(mkResp({ count: 3 }))
    const { result } = renderHook(() => useTeamUnreadCount(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})
