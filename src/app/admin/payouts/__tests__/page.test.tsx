import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockUserRole = 'SUPER_ADMIN'
const mockReplace = vi.fn()
const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/admin/payouts',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2025-01-01',
    to: '2025-01-31',
    preset: '30d' as const,
    setPreset: vi.fn(),
    customFrom: '2025-01-01',
    customTo: '2025-01-31',
    setCustomFrom: vi.fn(),
    setCustomTo: vi.fn(),
  }),
}))

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listPayouts: vi.fn(),
    payoutStats: vi.fn(),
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

import AdminPayoutsPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockListPayouts = vi.mocked(adminApi.listPayouts)
const mockPayoutStats = vi.mocked(adminApi.payoutStats)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const stats = {
  succeededCount: 100,
  failedCount: 5,
  processingCount: 3,
  pendingCount: 10,
  totalPaidKopecks: 5000000,
  totalPaid: 50000,
  successRate: 0.95,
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
  status: 'FAILED',
  flowType: 'BANK_TRANSFER',
  availableAt: '2025-01-10T10:00:00Z',
  attemptNo: 2,
  createdAt: '2025-01-10T10:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUserRole = 'SUPER_ADMIN'
})

describe('AdminPayoutsPage', () => {
  it('stats cards render counts', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('100')).toBeInTheDocument()
      expect(screen.getByText('5')).toBeInTheDocument()
      expect(screen.getByText('95.0%')).toBeInTheDocument()
    })
  })

  it('stats cards not rendered for SUPPORT (no VIEW_PAYOUT_STATS)', async () => {
    mockUserRole = 'SUPPORT'
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Выплаты')).toBeInTheDocument()
    })
    expect(screen.queryByText('Успешные')).not.toBeInTheDocument()
  })

  it('table renders rows with status badges', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => {
      // 'Ошибка' appears as filter button + badge — just check multiple exist
      expect(screen.getAllByText('Ошибка').length).toBeGreaterThanOrEqual(2)
      expect(screen.getByText('Банковский перевод')).toBeInTheDocument()
    })
  })

  it('status filter changes query', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    // Click 'Выполнена' status filter
    fireEvent.click(screen.getByRole('button', { name: 'Выполнена' }))
    expect(mockReplace).toHaveBeenCalled()
  })

  it('retry button opens ReasonDialog with warning', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    // DataSurface renders both card (mobile) and table (desktop) — multiple "Повторить"
    await waitFor(() => expect(screen.getAllByText('Повторить').length).toBeGreaterThanOrEqual(1))
    fireEvent.click(screen.getAllByText('Повторить')[0]!)
    expect(screen.getByText('Повторить выплату?')).toBeInTheDocument()
    expect(screen.getByText(/дублированию/)).toBeInTheDocument()
  })

  it('retry click does NOT navigate (stopPropagation)', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Повторить').length).toBeGreaterThanOrEqual(1))
    fireEvent.click(screen.getAllByText('Повторить')[0]!)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('role without RETRY_PAYOUT hides retry', async () => {
    mockUserRole = 'ADMIN'
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Банковский перевод')).toBeInTheDocument())
    expect(screen.queryByText('Повторить')).not.toBeInTheDocument()
  })

  it('DateRangePicker renders', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('7 дней')).toBeInTheDocument()
    })
  })

  it('from/to passed to listPayouts', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(mockListPayouts).toHaveBeenCalledWith(
        expect.objectContaining({ from: '2025-01-01', to: '2025-01-31' })
      )
    })
  })

  it('CSV button renders when payouts exist', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => expect(screen.getByTestId('csv-download')).toBeInTheDocument())
  })

  it('CSV button hidden when empty', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Выплаты')).toBeInTheDocument())
    expect(screen.queryByTestId('csv-download')).not.toBeInTheDocument()
  })

  it('CSV download creates blob link', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 1, totalElements: 1, number: 0, size: 20 } },
    } as never)
    const createObjectURL = vi.fn().mockReturnValue('blob:test')
    const revokeObjectURL = vi.fn()
    globalThis.URL.createObjectURL = createObjectURL
    globalThis.URL.revokeObjectURL = revokeObjectURL
    const clickSpy = vi.fn()
    const origCreateElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'a') {
        return { href: '', download: '', click: clickSpy } as unknown as HTMLAnchorElement
      }
      return origCreateElement(tag)
    })
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => expect(screen.getByTestId('csv-download')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('csv-download'))
    expect(createObjectURL).toHaveBeenCalled()
    vi.restoreAllMocks()
  })

  it('pagination buttons', async () => {
    mockPayoutStats.mockResolvedValue({ data: { success: true, data: stats } } as never)
    mockListPayouts.mockResolvedValue({
      data: { success: true, data: { content: [payout], totalPages: 3, totalElements: 50, number: 0, size: 20 } },
    } as never)
    render(<AdminPayoutsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('1 / 3')).toBeInTheDocument()
      expect(screen.getByText('Назад')).toBeDisabled()
      expect(screen.getByText('Далее')).not.toBeDisabled()
    })
  })
})
