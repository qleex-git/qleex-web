import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const PENDING_KEY = 'pendingPayment'
const VALID_BOOKING_UUID = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'
const VALID_NONCE_UUID   = 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0'

function validEntry(bookingId = VALID_BOOKING_UUID) {
  return JSON.stringify({ bookingId, createdAt: Date.now(), nonce: VALID_NONCE_UUID })
}

function expiredEntry(bookingId = VALID_BOOKING_UUID) {
  return JSON.stringify({ bookingId, createdAt: Date.now() - 2 * 60 * 60 * 1000, nonce: VALID_NONCE_UUID })
}

const mockGetById = vi.fn()

vi.mock('@/lib/api', () => ({
  bookingsApi: {
    getById: (...args: unknown[]) => mockGetById(...args),
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

import PaymentReturnPage from '../payment-return/page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  sessionStorage.clear()
  vi.clearAllMocks()
})

afterEach(() => {
  sessionStorage.clear()
  vi.useRealTimers() // ensure fake timers are always cleaned up
})

describe('PaymentReturnPage', () => {
  it('shows fallback when sessionStorage is empty', () => {
    render(<PaymentReturnPage />, { wrapper })
    expect(screen.getByText('Не удалось определить платёж')).toBeInTheDocument()
    expect(screen.getByText('Мои записи')).toBeInTheDocument()
  })

  it('shows fallback when TTL expired', () => {
    sessionStorage.setItem(PENDING_KEY, expiredEntry())
    render(<PaymentReturnPage />, { wrapper })
    expect(screen.getByText('Не удалось определить платёж')).toBeInTheDocument()
  })

  it('shows polling state while waiting', () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({ data: { data: { id: 'b1', paymentStatus: 'PENDING' } } })
    render(<PaymentReturnPage />, { wrapper })
    expect(screen.getByText('Проверяем оплату...')).toBeInTheDocument()
  })

  it('shows success when paymentStatus is CAPTURED', async () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({ data: { data: { id: 'b1', paymentStatus: 'CAPTURED', depositConfirmationUrl: null } } })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Оплата прошла!')).toBeInTheDocument()
    })
    expect(screen.getByText('Мои записи')).toBeInTheDocument()
  })

  it('shows success when paymentStatus is AUTHORIZED (two-stage hold)', async () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({ data: { data: { id: 'b1', paymentStatus: 'AUTHORIZED', depositConfirmationUrl: null } } })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Оплата прошла!')).toBeInTheDocument()
    })
  })

  it('shows error when paymentStatus is FAILED', async () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({ data: { data: { id: 'b1', paymentStatus: 'FAILED', depositConfirmationUrl: null } } })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Ошибка оплаты')).toBeInTheDocument()
    })
    expect(screen.queryByText('Попробовать снова')).not.toBeInTheDocument()
  })

  it('shows "Попробовать снова" when FAILED and allowed url', async () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({
      data: {
        data: {
          id: 'b1',
          paymentStatus: 'FAILED',
          depositConfirmationUrl: 'https://yoomoney.ru/api-pages/v2/payment-confirm/epl?orderId=abc',
        },
      },
    })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Попробовать снова')).toBeInTheDocument()
    })
  })

  it('disables "Попробовать снова" after click', async () => {
    const user = userEvent.setup()
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({
      data: {
        data: {
          id: 'b1',
          paymentStatus: 'FAILED',
          depositConfirmationUrl: 'https://yoomoney.ru/api-pages/v2/payment-confirm/epl?orderId=abc',
        },
      },
    })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => screen.getByText('Попробовать снова'))
    const btn = screen.getByText('Попробовать снова')
    await user.click(btn)
    expect(btn).toBeDisabled()
  })

  it('does not show "Попробовать снова" when FAILED and no url', async () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({
      data: { data: { id: 'b1', paymentStatus: 'FAILED', depositConfirmationUrl: undefined } },
    })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => screen.getByText('Ошибка оплаты'))
    expect(screen.queryByText('Попробовать снова')).not.toBeInTheDocument()
  })

  it('shows timeout state after 30s', async () => {
    vi.useFakeTimers()
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({ data: { data: { id: 'b1', paymentStatus: 'PENDING' } } })
    render(<PaymentReturnPage />, { wrapper })

    await act(async () => {
      vi.advanceTimersByTime(31_000)
    })
    expect(screen.getByText('Не удалось проверить')).toBeInTheDocument()
  })

  it('does not render sensitive booking details in DOM', async () => {
    sessionStorage.setItem(PENDING_KEY, validEntry())
    mockGetById.mockResolvedValue({
      data: {
        data: {
          id: 'b1',
          paymentStatus: 'CAPTURED',
          masterName: 'Секретный мастер',
          serviceTitle: 'Секретная услуга',
          clientId: 'client-secret-123',
          depositConfirmationUrl: 'https://yoomoney.ru/pay',
        },
      },
    })
    render(<PaymentReturnPage />, { wrapper })

    await waitFor(() => screen.getByText('Оплата прошла!'))
    expect(screen.queryByText('Секретный мастер')).not.toBeInTheDocument()
    expect(screen.queryByText('Секретная услуга')).not.toBeInTheDocument()
    expect(screen.queryByText('client-secret-123')).not.toBeInTheDocument()
  })
})
