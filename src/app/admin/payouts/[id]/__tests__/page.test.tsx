import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockUserRole = 'SUPER_ADMIN'

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'p1-abcdef12-3456-7890-abcd-ef1234567890' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    getPayout: vi.fn(),
    retryPayout: vi.fn(),
  },
  handleStaffError: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: mockUserRole } }
    return selector ? selector(state) : state
  },
}))

import AdminPayoutDetailPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockGetPayout = vi.mocked(adminApi.getPayout)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const failedPayout = {
  id: 'p1-abcdef12-3456-7890-abcd-ef1234567890',
  paymentId: 'pay1-abcdef12-3456-7890-abcd-ef12345678',
  grossAmountKopecks: 10000,
  grossAmount: 100,
  platformFeeKopecks: 1500,
  platformFee: 15,
  netAmountKopecks: 8500,
  netAmount: 85,
  status: 'FAILED',
  flowType: 'BANK_TRANSFER',
  availableAt: '2025-01-10T10:00:00Z',
  attemptNo: 2,
  errorMessage: 'Insufficient funds',
  createdAt: '2025-01-10T10:00:00Z',
}

const succeededPayout = {
  ...failedPayout,
  status: 'SUCCEEDED',
  errorMessage: undefined,
  processedAt: '2025-01-11T10:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUserRole = 'SUPER_ADMIN'
})

describe('AdminPayoutDetailPage', () => {
  it('renders payout detail fields', async () => {
    mockGetPayout.mockResolvedValue({ data: { success: true, data: failedPayout } } as never)
    render(<AdminPayoutDetailPage />, { wrapper })
    await waitFor(() => {
      // 'Ошибка' appears as badge + row label — just check both exist
      expect(screen.getAllByText('Ошибка').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Банковский перевод')).toBeInTheDocument()
      expect(screen.getByText('Insufficient funds')).toBeInTheDocument()
      expect(screen.getByText('2')).toBeInTheDocument()
    })
  })

  it('retry section for FAILED', async () => {
    mockGetPayout.mockResolvedValue({ data: { success: true, data: failedPayout } } as never)
    render(<AdminPayoutDetailPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Повторить выплату')).toBeInTheDocument()
    })
  })

  it('no retry for SUCCEEDED', async () => {
    mockGetPayout.mockResolvedValue({ data: { success: true, data: succeededPayout } } as never)
    render(<AdminPayoutDetailPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Выполнена')).toBeInTheDocument()
    })
    expect(screen.queryByText('Повторить выплату')).not.toBeInTheDocument()
  })

  it('back link', async () => {
    mockGetPayout.mockResolvedValue({ data: { success: true, data: failedPayout } } as never)
    render(<AdminPayoutDetailPage />, { wrapper })
    await waitFor(() => {
      const link = screen.getByText('Назад к выплатам')
      expect(link.closest('a')).toHaveAttribute('href', '/admin/payouts')
    })
  })

  it('error state shows QueryErrorCard', async () => {
    mockGetPayout.mockRejectedValue(new Error('fail'))
    render(<AdminPayoutDetailPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByTestId('query-error-card')).toBeInTheDocument()
    })
  })
})
