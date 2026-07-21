import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
import { useSalonMasters } from '@/hooks/useSalonMasters'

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

  /** Фаза 4 — те же сегмент-пиллы, что и на индивидуальном экране клиентов. */
  it('segment pills carry the 44px coarse-pointer floor', () => {
    render(<SalonClientsPage />, { wrapper })
    for (const f of screen.getAllByTestId('segment-filter')) {
      expect(f.className).toContain('[@media(pointer:coarse)]:min-h-11')
    }
  })

  it('segment pills wrap instead of scrolling out of sight', () => {
    render(<SalonClientsPage />, { wrapper })
    const bar = screen.getAllByTestId('segment-filter')[0]!.parentElement as HTMLElement
    expect(bar.className).toMatch(/flex-wrap/)
    expect(bar.className).not.toMatch(/overflow-x-auto/)
    expect(bar.className).not.toMatch(/scrollbar-none/)
  })

  /**
   * The staff filter is a Radix Select, which forbids an empty-string item value, so
   * "Все мастера" rides a `__all__` sentinel. That sentinel is a rendering detail — it
   * must never reach the query, which expects `'' | masterId` and maps '' → undefined.
   */
  it('sends the raw master id — never the "all staff" sentinel — to the clients query', async () => {
    // Radix relies on pointer-capture + scrollIntoView, neither implemented by jsdom.
    Element.prototype.hasPointerCapture = vi.fn(() => false)
    Element.prototype.releasePointerCapture = vi.fn()
    Element.prototype.scrollIntoView = vi.fn()

    vi.mocked(useSalonMasters).mockReturnValue({
      data: [{ id: 'sm-1', displayName: 'Мария' }],
    } as never)

    const user = userEvent.setup()
    render(<SalonClientsPage />, { wrapper })

    // Default state: nothing selected → no salonMasterId narrowing.
    expect(vi.mocked(useInfiniteSalonClients).mock.calls.at(-1)?.[0])
      .toMatchObject({ salonMasterId: undefined })

    await user.click(screen.getByTestId('staff-filter'))
    await user.click(await screen.findByRole('option', { name: 'Мария' }))

    expect(vi.mocked(useInfiniteSalonClients).mock.calls.at(-1)?.[0])
      .toMatchObject({ salonMasterId: 'sm-1' })

    // …and back to "all" collapses to undefined, not the '__all__' sentinel.
    await user.click(screen.getByTestId('staff-filter'))
    await user.click(await screen.findByRole('option', { name: 'Все мастера' }))

    expect(vi.mocked(useInfiniteSalonClients).mock.calls.at(-1)?.[0])
      .toMatchObject({ salonMasterId: undefined })
  })
})
