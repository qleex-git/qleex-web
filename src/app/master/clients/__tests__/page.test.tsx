import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/clients',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))
vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

const mockClients = [
  {
    clientId: 'c1',
    name: 'Anna',
    segment: 'LOYAL',
    riskLevel: 'LOW',
    totalVisits: 12,
    totalSpendRubles: 14400,
    avgSpendRubles: 1200,
    tags: [
      { id: 't1', name: 'VIP', color: '#EF4444' },
      { id: 't2', name: 'Аллергик' },
      { id: 't3', name: 'Частый' },
      { id: 't4', name: 'Extra' },
    ],
    internalRating: 4,
    lastVisitAt: '2025-03-12T10:00:00Z',
    overdueByDays: 5,
  },
]

vi.mock('@/hooks/useClientCrm', () => ({
  useInfiniteClients: () => ({
    data: { pages: [{ content: mockClients, totalElements: 1, totalPages: 1, number: 0, size: 20 }] },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  }),
  useBirthdays: () => ({
    data: [
      { clientId: 'c2', name: 'Олег', birthday: '1990-03-22', daysUntil: 1 },
    ],
  }),
  useTags: () => ({ data: [] }),
  useCreateTag: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTag: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTag: () => ({ mutate: vi.fn(), isPending: false }),
}))

import ClientsPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('ClientsPage', () => {
  it('renders heading', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByText('Клиенты')).toBeInTheDocument()
  })

  it('renders client cards with all fields', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('client-name')).toHaveTextContent('Anna')
  })

  it('shows tags (top 3 + overflow)', () => {
    render(<ClientsPage />, { wrapper })
    const tags = screen.getAllByTestId('client-tag')
    expect(tags).toHaveLength(3)
    expect(screen.getByTestId('tag-overflow')).toHaveTextContent('+1')
  })

  it('shows segment badge', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('client-segment')).toHaveTextContent('Постоянный')
  })

  it('shows rating stars', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('client-rating')).toBeInTheDocument()
  })

  it('shows overdue badge', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('overdue-badge')).toHaveTextContent('Просрочка 5 дн')
  })

  it('shows birthday widget', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('birthday-widget')).toHaveTextContent('Дни рождения (1)')
    expect(screen.getByTestId('birthday-widget')).toHaveTextContent('Олег')
  })

  it('has search input', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('search-input')).toBeInTheDocument()
  })

  it('has segment filters', () => {
    render(<ClientsPage />, { wrapper })
    const filters = screen.getAllByTestId('segment-filter')
    expect(filters.length).toBeGreaterThanOrEqual(5)
  })

  it('has sort select', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('sort-select')).toBeInTheDocument()
  })

  it('has tags manager button', () => {
    render(<ClientsPage />, { wrapper })
    expect(screen.getByTestId('tags-btn')).toBeInTheDocument()
  })
})
