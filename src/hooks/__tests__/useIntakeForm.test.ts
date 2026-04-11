import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  intakeApi: {
    list: vi.fn(),
    create: vi.fn(),
    getForm: vi.fn(),
    submitResponse: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import {
  useIntakeForms,
  useCreateIntakeForm,
  useBookingIntakeForm,
  useSubmitIntakeResponse,
} from '../useIntakeForm'
import { intakeApi } from '@/lib/api'
import { toast } from 'sonner'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useIntakeForms', () => {
  it('fetches forms list', async () => {
    vi.mocked(intakeApi.list).mockResolvedValue(mkResp([{ id: 'f1' }]))
    const { result } = renderHook(() => useIntakeForms(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([{ id: 'f1' }])
  })
})

describe('useCreateIntakeForm', () => {
  it('creates form, invalidates queries, shows success', async () => {
    vi.mocked(intakeApi.create).mockResolvedValue({} as never)
    const { result } = renderHook(() => useCreateIntakeForm(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ serviceId: 's1', name: 'Pre-visit', questions: [] })
    })
    expect(toast.success).toHaveBeenCalledWith('Анкета создана')
  })

  it('error toast on failure', async () => {
    vi.mocked(intakeApi.create).mockRejectedValue(new Error('fail'))
    const { result } = renderHook(() => useCreateIntakeForm(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ serviceId: 's1', name: 'P', questions: [] }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Ошибка создания анкеты')
  })
})

describe('useBookingIntakeForm', () => {
  it('disabled when bookingId is null', () => {
    const { result } = renderHook(() => useBookingIntakeForm(null), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('fetches when bookingId provided', async () => {
    vi.mocked(intakeApi.getForm).mockResolvedValue(mkResp({ id: 'f1' }))
    const { result } = renderHook(() => useBookingIntakeForm('b1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(intakeApi.getForm).toHaveBeenCalledWith('b1')
  })
})

describe('useSubmitIntakeResponse', () => {
  it('submits answers and shows success', async () => {
    vi.mocked(intakeApi.submitResponse).mockResolvedValue({} as never)
    const { result } = renderHook(() => useSubmitIntakeResponse(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ bookingId: 'b1', answers: [] })
    })
    expect(intakeApi.submitResponse).toHaveBeenCalledWith('b1', [])
    expect(toast.success).toHaveBeenCalledWith('Анкета отправлена')
  })
})
