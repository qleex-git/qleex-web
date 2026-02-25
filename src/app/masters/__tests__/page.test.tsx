import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useMasters', () => ({
  useMastersList: vi.fn(),
}))

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({ selectedCity: { slug: 'ekaterinburg', name: 'Екатеринбург' } }),
}))

import MastersPage from '../page'
import { useMastersList } from '@/hooks/useMasters'

const mockUseMastersList = vi.mocked(useMastersList)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('MastersPage', () => {
  it('renders page title with city', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersPage />, { wrapper })
    expect(screen.getByText(/Мастера · Екатеринбург/)).toBeInTheDocument()
  })

  it('renders search input', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersPage />, { wrapper })
    expect(screen.getByPlaceholderText('Поиск по имени или услуге')).toBeInTheDocument()
  })

  it('renders masters from hook data', () => {
    mockUseMastersList.mockReturnValue({
      data: [
        {
          id: 'm1',
          displayName: 'Мария',
          city: 'Екатеринбург',
          services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true }],
        },
      ],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersPage />, { wrapper })
    expect(screen.getByText('Мария')).toBeInTheDocument()
  })

  it('shows error message', () => {
    mockUseMastersList.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('fetch failed'),
    } as never)
    render(<MastersPage />, { wrapper })
    expect(screen.getByText('Не удалось загрузить мастеров')).toBeInTheDocument()
  })

  it('filters masters by search query', async () => {
    mockUseMastersList.mockReturnValue({
      data: [
        { id: 'm1', displayName: 'Мария', city: 'Екатеринбург', services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true }] },
        { id: 'm2', displayName: 'Алексей', city: 'Екатеринбург', services: [{ id: 's2', title: 'Стрижка', price: 1000, durationMinutes: 30, active: true }] },
      ],
      isLoading: false,
      error: null,
    } as never)

    const user = userEvent.setup()
    render(<MastersPage />, { wrapper })

    await user.type(screen.getByPlaceholderText('Поиск по имени или услуге'), 'Мария')
    expect(screen.getByText('Мария')).toBeInTheDocument()
    expect(screen.queryByText('Алексей')).not.toBeInTheDocument()
  })
})
