import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getSubscription: vi.fn(),
    subscribe: vi.fn(),
    cancelSubscription: vi.fn(),
  },
}))

import SubscriptionPage from '../page'
import { mastersApi } from '@/lib/api'

const mockGetSubscription = vi.mocked(mastersApi.getSubscription)
const mockSubscribe = vi.mocked(mastersApi.subscribe)
const mockCancelSubscription = vi.mocked(mastersApi.cancelSubscription)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('SubscriptionPage', () => {
  it('renders page title and plan cards', async () => {
    mockGetSubscription.mockResolvedValue({
      data: { success: true, data: null },
    } as never)

    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Подписка' })).toBeInTheDocument()
    })
    expect(screen.getByText('Free')).toBeInTheDocument()
    expect(screen.getByText('Premium')).toBeInTheDocument()
  })

  it('shows FREE features', async () => {
    mockGetSubscription.mockResolvedValue({
      data: { success: true, data: null },
    } as never)

    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Профиль в каталоге')).toBeInTheDocument()
    })
    expect(screen.getByText('Бронирование онлайн')).toBeInTheDocument()
    expect(screen.getByText('Управление расписанием')).toBeInTheDocument()
    expect(screen.getByText('Уведомления о записях')).toBeInTheDocument()
  })

  it('shows PREMIUM features', async () => {
    mockGetSubscription.mockResolvedValue({
      data: { success: true, data: null },
    } as never)

    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Приоритет в каталоге')).toBeInTheDocument()
    })
    expect(screen.getByText('Авто-подтверждение записей')).toBeInTheDocument()
    expect(screen.getByText('Расширенная аналитика')).toBeInTheDocument()
  })

  it('shows subscribe button when no subscription', async () => {
    mockGetSubscription.mockResolvedValue({
      data: { success: true, data: null },
    } as never)

    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Подписаться' })).toBeInTheDocument()
    })
  })

  it('calls subscribe on button click', async () => {
    mockGetSubscription.mockResolvedValue({
      data: { success: true, data: null },
    } as never)
    mockSubscribe.mockResolvedValue({
      data: { success: true, data: { id: 'sub1', plan: 'PREMIUM', status: 'ACTIVE', startsAt: '2025-01-01' } },
    } as never)

    const user = userEvent.setup()
    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Подписаться' })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Подписаться' }))

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalled()
    })
  })

  it('shows cancel button and "Текущий" badge when PREMIUM active', async () => {
    mockGetSubscription.mockResolvedValue({
      data: {
        success: true,
        data: { id: 'sub1', plan: 'PREMIUM', status: 'ACTIVE', startsAt: '2025-01-01', endsAt: '2025-02-01' },
      },
    } as never)

    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Отменить подписку' })).toBeInTheDocument()
    })
    // "Текущий" badge should appear on the Premium card
    const badges = screen.getAllByText('Текущий')
    expect(badges.length).toBeGreaterThan(0)
  })

  it('calls cancelSubscription on cancel button click', async () => {
    mockGetSubscription.mockResolvedValue({
      data: {
        success: true,
        data: { id: 'sub1', plan: 'PREMIUM', status: 'ACTIVE', startsAt: '2025-01-01', endsAt: '2025-02-01' },
      },
    } as never)
    mockCancelSubscription.mockResolvedValue({
      data: { success: true, data: { id: 'sub1', plan: 'PREMIUM', status: 'CANCELLED', startsAt: '2025-01-01' } },
    } as never)

    const user = userEvent.setup()
    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Отменить подписку' })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Отменить подписку' }))

    await waitFor(() => {
      expect(mockCancelSubscription).toHaveBeenCalled()
    })
  })

  it('shows expiry date when PREMIUM active', async () => {
    mockGetSubscription.mockResolvedValue({
      data: {
        success: true,
        data: { id: 'sub1', plan: 'PREMIUM', status: 'ACTIVE', startsAt: '2025-01-01', endsAt: '2025-02-01T00:00:00Z' },
      },
    } as never)

    await act(async () => { render(<SubscriptionPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText(/Действует до/)).toBeInTheDocument()
    })
  })
})
