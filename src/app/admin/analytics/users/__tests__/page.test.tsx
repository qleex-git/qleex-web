import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

vi.mock('@/hooks/admin/useAnalytics', () => ({
  useAnalyticsUsers: vi.fn(),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2024-01-01', to: '2024-01-31', preset: '30d' as const,
    setPreset: vi.fn(), customFrom: '', customTo: '',
    setCustomFrom: vi.fn(), setCustomTo: vi.fn(),
  }),
}))

import UsersAnalyticsPage from '../page'
import { useAnalyticsUsers } from '@/hooks/admin/useAnalytics'

const mockUsers = vi.mocked(useAnalyticsUsers)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const mockData = {
  dau: 120, wau: 450, mau: 1200,
  newUsersTimeline: [{ date: '2024-01-01', value: 10 }],
  activeUsersTimeline: [{ date: '2024-01-01', value: 50 }],
  usersByProvider: { PHONE: 800, TELEGRAM: 300, EMAIL: 100 },
  usersByRole: { CLIENT: 1000, MASTER: 150, ADMIN: 5, SUPPORT: 10, FINANCE: 3, SUPER_ADMIN: 1 },
  retentionCohorts: [
    { cohortWeek: '2024-W01', cohortSize: 100, retentionByWeek: [100, 60, 40] },
  ],
}

beforeEach(() => vi.clearAllMocks())

describe('UsersAnalyticsPage', () => {
  it('renders DAU/WAU/MAU', () => {
    mockUsers.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<UsersAnalyticsPage />, { wrapper })
    expect(screen.getByText('DAU')).toBeInTheDocument()
    expect(screen.getByText('120')).toBeInTheDocument()
    expect(screen.getByText('WAU')).toBeInTheDocument()
    expect(screen.getByText('450')).toBeInTheDocument()
    expect(screen.getByText('MAU')).toBeInTheDocument()
    expect(screen.getByText('1200')).toBeInTheDocument()
  })

  it('renders "Нет данных" when data is null', () => {
    mockUsers.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<UsersAnalyticsPage />, { wrapper })
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })

  it('renders section headings', () => {
    mockUsers.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<UsersAnalyticsPage />, { wrapper })
    expect(screen.getByText('Новые пользователи')).toBeInTheDocument()
    expect(screen.getByText('Активные пользователи')).toBeInTheDocument()
    expect(screen.getByText('По провайдерам')).toBeInTheDocument()
    expect(screen.getByText('По ролям')).toBeInTheDocument()
  })

  it('renders retention table', () => {
    mockUsers.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<UsersAnalyticsPage />, { wrapper })
    expect(screen.getByText('Retention когорты')).toBeInTheDocument()
    expect(screen.getByText('2024-W01')).toBeInTheDocument()
    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.getByText('60%')).toBeInTheDocument()
    expect(screen.getByText('40%')).toBeInTheDocument()
  })
})
