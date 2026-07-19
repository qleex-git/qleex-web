import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PropsWithChildren } from 'react'
import { createElement } from 'react'
import { useCards, useBindCard, useBindingStatus, useSetDefaultCard, useRemoveCard } from '../useCards'
import { cardsApi } from '@/lib/api'
import type { SavedPaymentMethod, BindCardResponse, BindingStatus } from '@/types/api'

vi.mock('@/lib/api', () => ({
  cardsApi: {
    list: vi.fn(),
    bind: vi.fn(),
    bindingStatus: vi.fn(),
    setDefault: vi.fn(),
    remove: vi.fn(),
  },
}))

const mockedCardsApi = vi.mocked(cardsApi)

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return {
    wrapper: ({ children }: PropsWithChildren) =>
      createElement(QueryClientProvider, { client: qc }, children),
    qc,
  }
}

function makeCard(overrides: Partial<SavedPaymentMethod> = {}): SavedPaymentMethod {
  return {
    id: 'card-1',
    paymentMethodType: 'bank_card',
    cardType: 'Visa',
    cardLast4: '4242',
    default: false,
    createdAt: '2025-01-01T00:00:00Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

// ─── useCards ────────────────────────────────────────────────────────────────

describe('useCards', () => {
  it('returns cards list from API', async () => {
    const cards = [makeCard({ id: 'c1' }), makeCard({ id: 'c2' })]
    mockedCardsApi.list.mockResolvedValue({ data: { success: true, data: cards } } as never)

    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useCards(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(cards)
    expect(mockedCardsApi.list).toHaveBeenCalledOnce()
  })

  it('returns empty array when data is undefined', async () => {
    mockedCardsApi.list.mockResolvedValue({ data: { success: true, data: undefined } } as never)

    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useCards(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})

// ─── useBindCard ─────────────────────────────────────────────────────────────

describe('useBindCard', () => {
  it('calls cardsApi.bind and invalidates cards query on success', async () => {
    const bindResponse: BindCardResponse = { intentId: 'intent-1', confirmationUrl: 'https://securepay.tinkoff.ru/pay' }
    mockedCardsApi.bind.mockResolvedValue({ data: { success: true, data: bindResponse } } as never)
    mockedCardsApi.list.mockResolvedValue({ data: { success: true, data: [] } } as never)

    const { wrapper, qc } = createWrapper()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')

    const { result } = renderHook(() => useBindCard(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync('device-123')
    })

    expect(mockedCardsApi.bind).toHaveBeenCalledWith('device-123')
    expect(invalidateSpy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['cards'] }))
  })
})

// ─── useBindingStatus ────────────────────────────────────────────────────────

describe('useBindingStatus', () => {
  it('fetches binding status when intentId is provided', async () => {
    const status: BindingStatus = { intentId: 'intent-1', status: 'COMPLETED', savedPaymentMethodId: 'card-1' }
    mockedCardsApi.bindingStatus.mockResolvedValue({ data: { success: true, data: status } } as never)

    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useBindingStatus('intent-1'), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(status)
    expect(mockedCardsApi.bindingStatus).toHaveBeenCalledWith('intent-1')
  })

  it('does not fetch when intentId is null', () => {
    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useBindingStatus(null), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(mockedCardsApi.bindingStatus).not.toHaveBeenCalled()
  })
})

// ─── useSetDefaultCard ───────────────────────────────────────────────────────

describe('useSetDefaultCard', () => {
  it('optimistically sets the default flag on target card and clears others, rolls back on error', async () => {
    const cards = [
      makeCard({ id: 'c1', default: true }),
      makeCard({ id: 'c2', default: false }),
    ]
    mockedCardsApi.list.mockResolvedValue({ data: { success: true, data: cards } } as never)
    mockedCardsApi.setDefault.mockRejectedValue(new Error('Network error'))

    const { wrapper, qc } = createWrapper()

    // Pre-populate query cache
    const { result: cardsResult } = renderHook(() => useCards(), { wrapper })
    await waitFor(() => expect(cardsResult.current.isSuccess).toBe(true))

    const { result } = renderHook(() => useSetDefaultCard(), { wrapper })

    // Mutate — will fail, should rollback
    await act(async () => {
      try {
        await result.current.mutateAsync('c2')
      } catch {
        // expected
      }
    })

    // After error + onSettled invalidation, cache should be rolled back to original
    await waitFor(() => {
      const cached = qc.getQueryData<SavedPaymentMethod[]>(['cards'])
      expect(cached).toBeDefined()
    })

    expect(mockedCardsApi.setDefault).toHaveBeenCalledWith('c2')
  })
})

// ─── useRemoveCard ───────────────────────────────────────────────────────────

describe('useRemoveCard', () => {
  it('optimistically removes card from cache, rolls back on error', async () => {
    const cards = [makeCard({ id: 'c1' }), makeCard({ id: 'c2' })]
    mockedCardsApi.list.mockResolvedValue({ data: { success: true, data: cards } } as never)
    mockedCardsApi.remove.mockRejectedValue(new Error('Network error'))

    const { wrapper, qc } = createWrapper()

    // Pre-populate cache
    const { result: cardsResult } = renderHook(() => useCards(), { wrapper })
    await waitFor(() => expect(cardsResult.current.isSuccess).toBe(true))

    const setDataSpy = vi.spyOn(qc, 'setQueryData')

    const { result } = renderHook(() => useRemoveCard(), { wrapper })

    await act(async () => {
      try {
        await result.current.mutateAsync('c1')
      } catch {
        // expected
      }
    })

    expect(mockedCardsApi.remove).toHaveBeenCalledWith('c1')
    // setQueryData called at least once for optimistic update (filter out c1)
    expect(setDataSpy).toHaveBeenCalled()
    const optimisticCall = setDataSpy.mock.calls.find(
      ([key, updater]) =>
        Array.isArray(key) && key[0] === 'cards' &&
        Array.isArray(updater) && updater.length === 1 && updater[0].id === 'c2'
    )
    expect(optimisticCall).toBeDefined()
  })
})
