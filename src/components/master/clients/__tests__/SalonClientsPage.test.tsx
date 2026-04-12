import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/master/clients',
}))

vi.mock('@/hooks/useSalonClientCrm', () => ({
  useInfiniteSalonClients: vi.fn(() => ({
    data: { pages: [{ content: [] }] },
    isLoading: false,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  })),
  useSalonBirthdays: vi.fn(() => ({ data: [], isLoading: false })),
}))

vi.mock('@/hooks/useSalonMasters', () => ({
  useSalonMasters: vi.fn(() => ({ data: [] })),
}))

import { SalonClientsPage } from '../SalonClientsPage'
import { useInfiniteSalonClients } from '@/hooks/useSalonClientCrm'

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('SalonClientsPage', () => {
  it('renders search input', () => {
    render(<SalonClientsPage />, { wrapper })
    const searchInput = screen.getAllByRole('textbox').find(el => el.getAttribute('placeholder')?.match(/поиск|клиент/i))
    expect(searchInput).toBeDefined()
  })

  it('shows empty state when no clients', () => {
    render(<SalonClientsPage />, { wrapper })
    expect(screen.getByText(/нет клиентов|пока пусто/i)).toBeInTheDocument()
  })

  it('renders client data when available', () => {
    vi.mocked(useInfiniteSalonClients).mockReturnValue({
      data: {
        pages: [{
          content: [
            {
              id: 'c1', name: 'Анна', phone: '+79991234567', totalVisits: 5,
              totalSpendRubles: 7500, segment: 'REGULAR', riskLevel: 'LOW',
              tags: [], lastVisitAt: '2025-06-01T00:00:00Z', avgSpendRubles: 1500,
              avgVisitIntervalDays: 28, birthday: null, internalRating: 0,
            },
          ],
        }],
      },
      isLoading: false,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as never)
    render(<SalonClientsPage />, { wrapper })
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })
})
