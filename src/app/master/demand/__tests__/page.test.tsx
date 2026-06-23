import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({ demandApi: { getHeatmap: vi.fn() } }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

import MasterDemandPage from '../page'
import { demandApi } from '@/lib/api'
import { notFound } from 'next/navigation'

const mockGet = vi.mocked(demandApi.getHeatmap)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const heatmap = {
  windowDays: 90, totalBookings: 6,
  cells: [{ dayOfWeek: 1, hour: 10, count: 3 }, { dayOfWeek: 1, hour: 14, count: 1 }, { dayOfWeek: 5, hour: 18, count: 2 }],
  busiest: [{ dayOfWeek: 1, hour: 10, count: 3 }], peakDayOfWeek: 1,
}
const resolve = (data: unknown) => ({ data: { success: true, data } }) as never

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_DEMAND_ENABLED', 'true')
})

describe('Master Demand Heatmap Page', () => {
  it('calls notFound() when the demand flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_DEMAND_ENABLED', 'false')
    mockGet.mockResolvedValue(resolve(heatmap))
    expect(() => render(<MasterDemandPage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('renders the grid + peak-day insight when there is data', async () => {
    mockGet.mockResolvedValue(resolve(heatmap))

    await act(async () => { render(<MasterDemandPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByTestId('master-demand-grid')).toBeInTheDocument())
    expect(screen.getByTestId('master-demand-insight')).toHaveTextContent(/Пик записей.*понедельник/)
    expect(mockNotFound).not.toHaveBeenCalled()
  })

  it('shows an empty state when there is no booking history', async () => {
    mockGet.mockResolvedValue(resolve({ windowDays: 90, totalBookings: 0, cells: [], busiest: [], peakDayOfWeek: null }))

    await act(async () => { render(<MasterDemandPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByText(/Пока недостаточно записей/)).toBeInTheDocument())
    expect(screen.queryByTestId('master-demand-grid')).not.toBeInTheDocument()
  })
})
