import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  salonCrmApi: {
    getClients: vi.fn(),
    getBirthdays: vi.fn(),
    getClientVisits: vi.fn(),
  },
}))

import {
  useInfiniteSalonClients,
  useSalonBirthdays,
  useSalonClientVisits,
} from '../useSalonClientCrm'
import { salonCrmApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useInfiniteSalonClients', () => {
  it('fetches first page of clients', async () => {
    vi.mocked(salonCrmApi.getClients).mockResolvedValue(mkResp({ content: [{ id: 'c1' }] }))
    const { result } = renderHook(() => useInfiniteSalonClients({ size: 20 }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(salonCrmApi.getClients).toHaveBeenCalledWith(expect.objectContaining({ page: 0, size: 20 }))
  })

  it('uses default size of 20 when not specified', async () => {
    vi.mocked(salonCrmApi.getClients).mockResolvedValue(mkResp({ content: [] }))
    renderHook(() => useInfiniteSalonClients(), { wrapper })
    await waitFor(() => {
      expect(salonCrmApi.getClients).toHaveBeenCalledWith(expect.objectContaining({ size: 20 }))
    })
  })
})

describe('useSalonBirthdays', () => {
  it('fetches birthdays for default 7 days', async () => {
    vi.mocked(salonCrmApi.getBirthdays).mockResolvedValue(mkResp([{ id: 'c1' }]))
    const { result } = renderHook(() => useSalonBirthdays(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(salonCrmApi.getBirthdays).toHaveBeenCalledWith(7)
  })

  it('forwards custom days', async () => {
    vi.mocked(salonCrmApi.getBirthdays).mockResolvedValue(mkResp([]))
    renderHook(() => useSalonBirthdays(30), { wrapper })
    await waitFor(() => expect(salonCrmApi.getBirthdays).toHaveBeenCalledWith(30))
  })
})

describe('useSalonClientVisits', () => {
  it('disabled when clientId is undefined', () => {
    const { result } = renderHook(() => useSalonClientVisits(undefined), { wrapper })
    expect(result.current.isLoading).toBe(false)
    expect(salonCrmApi.getClientVisits).not.toHaveBeenCalled()
  })

  it('fetches visits when clientId provided', async () => {
    vi.mocked(salonCrmApi.getClientVisits).mockResolvedValue(mkResp([{ id: 'v1' }]))
    const { result } = renderHook(() => useSalonClientVisits('c1'), { wrapper })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(salonCrmApi.getClientVisits).toHaveBeenCalledWith('c1')
  })
})
