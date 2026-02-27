import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
vi.mock('@/hooks/useBookings', () => ({
  useBookings: vi.fn(),
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: { getEarnings: vi.fn() },
}))

import DashboardPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { useBookings } from '@/hooks/useBookings'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)
const mockUseBookings = vi.mocked(useBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('Master Dashboard Page', () => {
  it('returns null when not authenticated', async () => {
    mockUseRequireAuth.mockReturnValue(false as never)
    mockUseAuthStore.mockReturnValue({ user: null } as never)
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    const { container } = await act(async () =>
      render(<DashboardPage />, { wrapper })
    )

    expect(container.innerHTML).toBe('')
  })

  it('shows "Доступ только для мастеров" for CLIENT role', async () => {
    mockUseRequireAuth.mockReturnValue(true as never)
    mockUseAuthStore.mockReturnValue({ user: { role: 'CLIENT' } } as never)
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText(/Доступ только для мастеров/i)).toBeInTheDocument()
    })
  })

  it('renders "Дашборд" heading for MASTER role', async () => {
    mockUseRequireAuth.mockReturnValue(true as never)
    mockUseAuthStore.mockReturnValue({ user: { role: 'MASTER', name: 'Анна' } } as never)
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Дашборд/i })).toBeInTheDocument()
    })
  })
})
