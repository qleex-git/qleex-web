import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockUserRole = 'SUPER_ADMIN'

const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/admin/payments',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listStuckPayments: vi.fn(),
    getProviderState: vi.fn(),
    forceCapture: vi.fn(),
    forceCancel: vi.fn(),
  },
  handleStaffError: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: mockUserRole } }
    return selector ? selector(state) : state
  },
}))

import AdminPaymentsPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockListStuck = vi.mocked(adminApi.listStuckPayments)
const mockGetProviderState = vi.mocked(adminApi.getProviderState)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const stuckPayment = {
  paymentId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  bookingId: 'b1b2c3d4-e5f6-7890-abcd-ef1234567890',
  provider: 'TBANK',
  amountKopecks: 500000,
  createdAt: '2025-01-10T10:00:00Z',
  holdExpiresAt: '2025-01-17T10:00:00Z',
  providerRawStatus: 'authorized',
  ageHours: 12,
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUserRole = 'SUPER_ADMIN'
})

describe('AdminPaymentsPage', () => {
  it('renders stuck payments with data', async () => {
    mockListStuck.mockResolvedValue({ data: { success: true, data: [stuckPayment] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table
      expect(screen.getAllByText('TBANK').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('hours selector changes query', async () => {
    mockListStuck.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    fireEvent.click(screen.getByText('24ч'))
    // useFilterParams writes hours to URL via router.replace
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('hours=24'),
        expect.anything(),
      )
    })
  })

  it('force-capture opens ReasonDialog', async () => {
    mockListStuck.mockResolvedValue({ data: { success: true, data: [stuckPayment] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Захватить').length).toBeGreaterThanOrEqual(1))
    fireEvent.click(screen.getAllByText('Захватить')[0]!)
    expect(screen.getByText('Захватить платёж вручную?')).toBeInTheDocument()
  })

  it('force-cancel shows destructive variant', async () => {
    mockListStuck.mockResolvedValue({ data: { success: true, data: [stuckPayment] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Отменить').length).toBeGreaterThanOrEqual(1))
    fireEvent.click(screen.getAllByText('Отменить')[0]!)
    expect(screen.getByText('Отменить платёж вручную?')).toBeInTheDocument()
  })

  it('empty state', async () => {
    mockListStuck.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Застрявших платежей нет')).toBeInTheDocument()
    })
  })

  it('Детали opens provider state sheet', async () => {
    mockListStuck.mockResolvedValue({ data: { success: true, data: [stuckPayment] } } as never)
    mockGetProviderState.mockResolvedValue({ data: { success: true, data: { status: 'authorized' } } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Детали').length).toBeGreaterThanOrEqual(1))
    fireEvent.click(screen.getAllByText('Детали')[0]!)
    expect(screen.getByText('Закрыть')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Скопировать')).toBeInTheDocument())
  })

  it('role without FORCE_CAPTURE hides capture button', async () => {
    mockUserRole = 'SUPPORT'
    mockListStuck.mockResolvedValue({ data: { success: true, data: [stuckPayment] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('TBANK').length).toBeGreaterThanOrEqual(1))
    expect(screen.queryByText('Захватить')).not.toBeInTheDocument()
    expect(screen.queryByText('Отменить')).not.toBeInTheDocument()
  })

  it('role without VIEW_PAYMENTS shows AccessDenied', () => {
    mockUserRole = 'CLIENT'
    mockListStuck.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminPaymentsPage />, { wrapper })
    expect(screen.getByText('Нет доступа')).toBeInTheDocument()
  })
})
