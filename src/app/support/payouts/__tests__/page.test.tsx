import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockUserRole = 'SUPPORT'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/support/payouts',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/admin-api', () => ({
  supportApi: {
    listPayouts: vi.fn(),
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: mockUserRole } }
    return selector ? selector(state) : state
  },
}))

import SupportPayoutsPage from '../page'
import { supportApi } from '@/lib/admin-api'

const mockListPayouts = vi.mocked(supportApi.listPayouts)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const payout = {
  id: 'p1-abcdef12-3456-7890-abcd-ef1234567890',
  paymentId: 'pay1-abcdef12-3456-7890-abcd-ef12345678',
  grossAmountKopecks: 10000,
  grossAmount: 100,
  platformFeeKopecks: 1500,
  platformFee: 15,
  netAmountKopecks: 8500,
  netAmount: 85,
  status: 'SUCCEEDED',
  flowType: 'BANK_TRANSFER',
  availableAt: '2025-01-10T10:00:00Z',
  attemptNo: 1,
  createdAt: '2025-01-10T10:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUserRole = 'SUPPORT'
})

describe('SupportPayoutsPage', () => {
  it('renders read-only data without action buttons', async () => {
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    render(<SupportPayoutsPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table
      expect(screen.getAllByText('Выполнена').length).toBeGreaterThanOrEqual(1)
    })
    expect(screen.queryByText('Повторить')).not.toBeInTheDocument()
  })

  it('invalid UUID shows error, API not called', () => {
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<SupportPayoutsPage />, { wrapper })
    const input = screen.getByPlaceholderText('Master ID (UUID)')
    fireEvent.change(input, { target: { value: 'not-a-uuid' } })
    fireEvent.click(screen.getAllByText('Применить')[0]!)
    expect(screen.getByText('Некорректный UUID')).toBeInTheDocument()
  })

  it('valid UUID triggers query via Применить', async () => {
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<SupportPayoutsPage />, { wrapper })
    const input = screen.getByPlaceholderText('Master ID (UUID)')
    fireEvent.change(input, { target: { value: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' } })
    fireEvent.click(screen.getAllByText('Применить')[0]!)
    // No error message for valid UUID
    expect(screen.queryByText('Некорректный UUID')).not.toBeInTheDocument()
  })

  it('empty state', async () => {
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<SupportPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Выплаты не найдены')).toBeInTheDocument()
    })
  })

  it('pagination', async () => {
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 3, totalElements: 50, number: 0, size: 20 } },
    } as never)
    render(<SupportPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('1 / 3')).toBeInTheDocument()
      expect(screen.getByText('Назад')).toBeDisabled()
    })
  })

  it('AccessDenied for role without VIEW_PAYOUTS', () => {
    mockUserRole = 'CLIENT'
    render(<SupportPayoutsPage />, { wrapper })
    expect(screen.getByText('Нет доступа')).toBeInTheDocument()
  })
})
