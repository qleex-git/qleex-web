import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/admin/useAnalytics', () => ({
  useAnalyticsFunnel: vi.fn(),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2024-01-01', to: '2024-01-31', preset: '30d' as const,
    setPreset: vi.fn(), customFrom: '', customTo: '',
    setCustomFrom: vi.fn(), setCustomTo: vi.fn(),
  }),
}))

import FunnelAnalyticsPage from '../page'
import { useAnalyticsFunnel } from '@/hooks/admin/useAnalytics'

const mockFunnel = vi.mocked(useAnalyticsFunnel)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const steps = [
  { name: 'page_view', count: 1000, conversionFromPrevious: null, conversionFromFirst: 100 },
  { name: 'booking_started', count: 300, conversionFromPrevious: 30, conversionFromFirst: 30 },
  { name: 'booking_success', count: 100, conversionFromPrevious: 33.3, conversionFromFirst: 10 },
]

beforeEach(() => vi.clearAllMocks())

describe('FunnelAnalyticsPage', () => {
  it('renders funnel with steps', () => {
    mockFunnel.mockReturnValue({ data: { steps }, isLoading: false } as never)
    render(<FunnelAnalyticsPage />, { wrapper })
    expect(screen.getByText('Воронка записи')).toBeInTheDocument()
    expect(screen.getByText('Просмотр страницы')).toBeInTheDocument()
    expect(screen.getByText('1000')).toBeInTheDocument()
  })

  it('renders drop-off analysis', () => {
    mockFunnel.mockReturnValue({ data: { steps }, isLoading: false } as never)
    render(<FunnelAnalyticsPage />, { wrapper })
    expect(screen.getByText('Анализ потерь')).toBeInTheDocument()
    // page_view → booking_started: drop 700 (70.0% потеря)
    expect(screen.getByText(/page_view → booking_started/)).toBeInTheDocument()
    expect(screen.getByText(/-700/)).toBeInTheDocument()
  })

  it('renders empty funnel message', () => {
    mockFunnel.mockReturnValue({ data: { steps: [] }, isLoading: false } as never)
    render(<FunnelAnalyticsPage />, { wrapper })
    expect(screen.getByText('Нет данных о воронке. Начните собирать события.')).toBeInTheDocument()
  })

  it('renders "Нет данных" when data is null', () => {
    mockFunnel.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<FunnelAnalyticsPage />, { wrapper })
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })
})
