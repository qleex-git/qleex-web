import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const remindMock = vi.fn()
let summaryData: unknown = { periodDays: 30, recoveredRubles: 12000, recoveredCount: 4, sentCount: 10, atRiskCount: 3 }
let clientRows: unknown[] = [{ clientId: 'c1', name: 'Анна', lastVisitAt: '2026-03-01T10:00:00Z', overdueByDays: 21, segment: 'LAPSED' }]

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: () => true }))
vi.mock('@/hooks/useRetention', () => ({
  useRetentionSummary: () => ({ data: summaryData }),
  useRemindAll: () => ({ mutate: remindMock, isPending: false }),
}))
vi.mock('@/hooks/useClientCrm', () => ({
  useInfiniteClients: () => ({
    data: { pages: [{ content: clientRows }] },
    isLoading: false, hasNextPage: false, fetchNextPage: vi.fn(), isFetchingNextPage: false,
  }),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: { getMyProfile: () => Promise.resolve({ data: { data: { services: [] } } }) },
}))
vi.mock('@/components/master/ClientCardSheet', () => ({ ClientCardSheet: () => null }))
vi.mock('@/components/master/calendar/WalkInBookingSheet', () => ({ WalkInBookingSheet: () => null }))

import WinBackPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('WinBackPage', () => {
  beforeEach(() => {
    remindMock.mockReset()
    summaryData = { periodDays: 30, recoveredRubles: 12000, recoveredCount: 4, sentCount: 10, atRiskCount: 3 }
    clientRows = [{ clientId: 'c1', name: 'Анна', lastVisitAt: '2026-03-01T10:00:00Z', overdueByDays: 21, segment: 'LAPSED' }]
  })

  it('shows recovered revenue, the at-risk count, and the lapsed list', () => {
    render(<WinBackPage />, { wrapper })
    expect(screen.getByTestId('winback-recovered')).toHaveTextContent(/12\s?000\s*₽/)
    expect(screen.getByTestId('winback-remind-all')).toHaveTextContent('Напомнить всем (3)')
    expect(screen.getByTestId('winback-list')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('fires the bulk remind on tap', () => {
    render(<WinBackPage />, { wrapper })
    fireEvent.click(screen.getByTestId('winback-remind-all'))
    expect(remindMock).toHaveBeenCalledTimes(1)
  })

  it('disables remind and shows the empty state when nobody is at risk', () => {
    summaryData = { periodDays: 30, recoveredRubles: 0, recoveredCount: 0, sentCount: 0, atRiskCount: 0 }
    clientRows = []
    render(<WinBackPage />, { wrapper })
    expect(screen.getByTestId('winback-remind-all')).toBeDisabled()
    expect(screen.getByTestId('winback-empty')).toBeInTheDocument()
  })
})
