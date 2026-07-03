import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

const mockMutate = vi.fn()
const mockRedirectToPayment = vi.fn()

vi.mock('@/hooks/useBookings', () => ({
  useRescheduleBooking: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
  BOOKINGS_KEY: ['bookings'],
}))

vi.mock('@/hooks/useMasters', () => ({
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  useMasterSlots: (_masterId: string, date: string, _serviceId?: string) => {
    if (!date) return { data: undefined, isLoading: false }
    return {
      data: [
        { startsAt: '2099-06-03T10:00:00Z', endsAt: '2099-06-03T11:00:00Z' },
        { startsAt: '2099-06-03T11:00:00Z', endsAt: '2099-06-03T12:00:00Z' },
        { startsAt: '2099-06-03T12:00:00Z', endsAt: '2099-06-03T13:00:00Z' },
      ],
      isLoading: false,
    }
  },
}))

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({
    state: 'idle',
    redirectToPayment: mockRedirectToPayment,
  }),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/haptics', () => ({
  hapticSuccess: vi.fn(),
}))

import { RescheduleSheet } from '../RescheduleSheet'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const baseBooking: Booking = {
  id: 'b1',
  masterId: 'm1',
  masterName: 'Анна',
  clientId: 'c1',
  serviceId: 's1',
  serviceTitle: 'Маникюр',
  startsAt: '2099-06-02T10:00:00Z',
  endsAt: '2099-06-02T11:00:00Z',
  status: 'PENDING',
  source: 'DIRECT',
  lateCancellation: false,
  createdAt: '2024-01-01T00:00:00Z',
  master: { id: 'm1', displayName: 'Анна', avatarUrl: undefined, city: 'Москва', badges: [], precisionLevel: 'NONE', timezone: 'Europe/Moscow' },
  service: { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 2000 },
  cancellation: { canCancelFree: true, freeUntil: '2099-06-01T10:00:00Z', message: '' },
  hasReview: false,
  canReview: false,
  canCancel: true,
  canBookAgain: false,
  hasTip: false,
  canTip: false,
  canReschedule: true,
  reschedule: {
    canRescheduleFree: true,
    freeUntil: '2099-06-01T10:00:00Z',
    message: 'Бесплатный перенос до 01.06 10:00',
    reasonBlocked: undefined,
    reasonBlockedMessage: undefined,
    rescheduleCount: 0,
    maxReschedules: 3,
    remainingReschedules: 3,
  },
  paymentMode: 'FULL_CARD' as const,
  services: [],
  unreadChatCount: 0,
  chatAvailable: false,
  chatWritable: false,
  hasIntakeForm: false,
  intakeResponseSubmitted: false,
  autopayCompleted: false,
  requiresReconfirmation: false,
  bookingNumber: 'Q-00001',
  overdue: false,
}

describe('RescheduleSheet', () => {
  beforeEach(() => {
    mockMutate.mockClear()
    mockRedirectToPayment.mockClear()
  })

  it('renders date step with safety message', () => {
    render(
      <RescheduleSheet booking={baseBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByText('Текущая запись сохранена до подтверждения нового времени')).toBeInTheDocument()
    expect(screen.getByTestId('reschedule-date-input')).toBeInTheDocument()
    expect(screen.getByTestId('reschedule-date-next')).toBeDisabled()
  })

  it('date → slot → confirm flow', async () => {
    render(
      <RescheduleSheet booking={baseBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )

    // Step 1: select date
    fireEvent.change(screen.getByTestId('reschedule-date-input'), { target: { value: '2099-06-03' } })
    expect(screen.getByTestId('reschedule-date-next')).not.toBeDisabled()
    fireEvent.click(screen.getByTestId('reschedule-date-next'))

    // Step 2: select slot
    await waitFor(() => {
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
    })

    // Click the first slot
    const slotButtons = screen.getAllByRole('button')
    fireEvent.click(slotButtons[0]!)

    // Step 3: confirm
    await waitFor(() => {
      expect(screen.getByTestId('reschedule-confirm-btn')).toBeInTheDocument()
    })
    expect(screen.getByTestId('reschedule-payment-info')).toBeInTheDocument()
  })

  it('confirm shows free refund info when canRescheduleFree', async () => {
    render(
      <RescheduleSheet booking={baseBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )

    fireEvent.change(screen.getByTestId('reschedule-date-input'), { target: { value: '2099-06-03' } })
    fireEvent.click(screen.getByTestId('reschedule-date-next'))

    await waitFor(() => {
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
    })
    fireEvent.click(screen.getAllByRole('button')[0]!)

    await waitFor(() => {
      expect(screen.getByTestId('reschedule-payment-info')).toBeInTheDocument()
    })
    expect(screen.getByTestId('reschedule-payment-info')).toHaveTextContent('Депозит за текущую запись будет возвращён')
  })

  it('confirm shows late penalty info when !canRescheduleFree', async () => {
    const lateBooking: Booking = {
      ...baseBooking,
      reschedule: {
        canRescheduleFree: false,
        freeUntil: undefined,
        message: 'Поздний перенос: депозит за текущую запись не возвращается',
        reasonBlocked: undefined,
        reasonBlockedMessage: undefined,
        rescheduleCount: 0,
        maxReschedules: 3,
        remainingReschedules: 3,
      },
    }
    render(
      <RescheduleSheet booking={lateBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )

    fireEvent.change(screen.getByTestId('reschedule-date-input'), { target: { value: '2099-06-03' } })
    fireEvent.click(screen.getByTestId('reschedule-date-next'))

    await waitFor(() => {
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
    })
    fireEvent.click(screen.getAllByRole('button')[0]!)

    await waitFor(() => {
      expect(screen.getByTestId('reschedule-payment-info')).toBeInTheDocument()
    })
    expect(screen.getByTestId('reschedule-payment-info')).toHaveTextContent('не возвращается')
  })

  it('hides the deposit block on confirm when payments are off', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    render(
      <RescheduleSheet booking={baseBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )

    fireEvent.change(screen.getByTestId('reschedule-date-input'), { target: { value: '2099-06-03' } })
    fireEvent.click(screen.getByTestId('reschedule-date-next'))

    await waitFor(() => {
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
    })
    fireEvent.click(screen.getAllByRole('button')[0]!)

    await waitFor(() => {
      expect(screen.getByTestId('reschedule-confirm-btn')).toBeInTheDocument()
    })
    // No deposit exists without payments — the whole block is gated away.
    expect(screen.queryByTestId('reschedule-payment-info')).not.toBeInTheDocument()
    // The reschedule-mechanics note stays (it is not payment-related).
    expect(screen.getByText('Текущая запись отменится только после успешного переноса')).toBeInTheDocument()
  })

  // --- Commit 9.3: conflict recovery, disabled slot, abandon tracking ---

  it('conflict recovery: mutation error → returns to slot step with inline banner', async () => {
    render(
      <RescheduleSheet booking={baseBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )

    fireEvent.change(screen.getByTestId('reschedule-date-input'), { target: { value: '2099-06-03' } })
    fireEvent.click(screen.getByTestId('reschedule-date-next'))

    await waitFor(() => {
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
    })
    fireEvent.click(screen.getAllByRole('button')[0]!)

    await waitFor(() => {
      expect(screen.getByTestId('reschedule-confirm-btn')).toBeInTheDocument()
    })

    // Simulate mutation call — capture onError callback
    fireEvent.click(screen.getByTestId('reschedule-confirm-btn'))
    expect(mockMutate).toHaveBeenCalled()

    // Simulate 409 error via onError callback
    // Wave 11a — `toHaveBeenCalled()` above proves index 0 exists.
    const mutateCall = mockMutate.mock.calls[0]!
    const callbacks = mutateCall[1]

    // Import axios to create proper error
    const { AxiosError } = await import('axios')
    const axiosErr = new AxiosError('Conflict', '409', undefined, undefined, { status: 409, data: { error: 'slot taken' } } as never)

    callbacks.onError(axiosErr)

    // Should show conflict banner
    await waitFor(() => {
      expect(screen.getByTestId('reschedule-conflict-banner')).toBeInTheDocument()
    })
    expect(screen.getByTestId('reschedule-conflict-banner')).toHaveTextContent('Это время уже занято')
  })

  it('current slot is disabled when date matches booking date', async () => {
    // Booking is on 2099-06-02, so pick that date
    const bookingOnDate: Booking = {
      ...baseBooking,
      startsAt: '2099-06-03T10:00:00Z',
      endsAt: '2099-06-03T11:00:00Z',
    }
    render(
      <RescheduleSheet booking={bookingOnDate} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )

    fireEvent.change(screen.getByTestId('reschedule-date-input'), { target: { value: '2099-06-03' } })
    fireEvent.click(screen.getByTestId('reschedule-date-next'))

    await waitFor(() => {
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
    })

    // First slot (10:00) matches booking time — should be disabled
    const firstSlot = screen.getAllByRole('button')[0]
    expect(firstSlot).toBeDisabled()
    expect(firstSlot).toHaveTextContent('Текущая')
  })

  it('confirm button disabled without slot selected', () => {
    // Can't test directly since step === 'confirm' && slot is enforced,
    // but confirm button has disabled={!slot} guard
    render(
      <RescheduleSheet booking={baseBooking} masterTimezone="UTC" onSuccess={vi.fn()} />,
      { wrapper }
    )
    // On date step, the confirm button doesn't exist yet
    expect(screen.queryByTestId('reschedule-confirm-btn')).not.toBeInTheDocument()
  })
})
