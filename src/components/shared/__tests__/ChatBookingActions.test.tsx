import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

const mockPush = vi.fn()
vi.mock('next/navigation', async () => {
  const actual = await vi.importActual<object>('next/navigation')
  return {
    ...actual,
    useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
  }
})

const mockCancelMutate = vi.fn()
const mockCompleteMutate = vi.fn()
vi.mock('@/hooks/useBookings', () => ({
  useCancelBooking: () => ({ mutate: mockCancelMutate, isPending: false }),
  useCompleteBooking: () => ({ mutate: mockCompleteMutate, isPending: false }),
}))

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
// Sub-sheets are dynamically imported; render is gated by canReview/canReschedule so they don't mount here.

import { ChatBookingActions } from '../ChatBookingActions'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const base: Booking = {
  id: 'b1',
  masterId: 'm1',
  masterName: 'Анна',
  clientId: 'c1',
  serviceId: 's1',
  serviceTitle: 'Маникюр',
  startsAt: '2099-03-15T10:00:00Z',
  endsAt: '2099-03-15T11:00:00Z',
  status: 'PENDING',
  source: 'DIRECT',
  lateCancellation: false,
  createdAt: '2024-01-01T00:00:00Z',
  master: { id: 'm1', displayName: 'Анна', avatarUrl: undefined, city: 'Москва', badges: [], precisionLevel: 'NONE', timezone: 'Europe/Moscow' },
  service: { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 2000 },
  cancellation: { canCancelFree: true, freeUntil: '2099-03-14T10:00:00Z', message: '' },
  hasReview: false,
  canReview: false,
  canCancel: false,
  canBookAgain: false,
  hasTip: false,
  canTip: false,
  tipWindowEndsAt: undefined,
  canReschedule: false,
  reschedule: { canRescheduleFree: false, message: '', rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
  paymentMode: 'FULL_CARD',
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
} as Booking

const noop = () => {}

describe('ChatBookingActions', () => {
  beforeEach(() => {
    mockPush.mockClear()
    mockCancelMutate.mockClear()
    mockCompleteMutate.mockClear()
  })

  it('renders nothing when no action applies', () => {
    const { container } = render(
      <ChatBookingActions booking={base} viewerRole="CLIENT" onNavigateAway={noop} onOpenReview={noop} />,
      { wrapper },
    )
    expect(container.querySelector('[data-testid="chat-booking-actions"]')).toBeNull()
  })

  it('CLIENT: shows "Записаться снова" and navigates with source=rebook', () => {
    const onNav = vi.fn()
    render(
      <ChatBookingActions booking={{ ...base, status: 'COMPLETED', canBookAgain: true }} viewerRole="CLIENT" onNavigateAway={onNav} onOpenReview={noop} />,
      { wrapper },
    )
    fireEvent.click(screen.getByTestId('chat-action-rebook'))
    expect(onNav).toHaveBeenCalled()
    expect(mockPush).toHaveBeenCalledWith('/masters/m1?serviceId=s1&source=rebook')
  })

  it('CLIENT review delegates to the shared onOpenReview (single review sheet)', () => {
    const onReview = vi.fn()
    render(
      <ChatBookingActions booking={{ ...base, status: 'COMPLETED', canReview: true }} viewerRole="CLIENT" onNavigateAway={noop} onOpenReview={onReview} />,
      { wrapper },
    )
    fireEvent.click(screen.getByTestId('chat-action-review'))
    expect(onReview).toHaveBeenCalled()
  })

  it('CLIENT cancel is NOT one-tap — opens a confirm dialog first', () => {
    render(
      <ChatBookingActions booking={{ ...base, canCancel: true }} viewerRole="CLIENT" onNavigateAway={noop} onOpenReview={noop} />,
      { wrapper },
    )
    fireEvent.click(screen.getByTestId('chat-action-cancel'))
    // mutate must NOT fire on the first tap
    expect(mockCancelMutate).not.toHaveBeenCalled()
    // confirm dialog appears; confirming triggers the mutation
    fireEvent.click(screen.getByTestId('chat-cancel-confirm'))
    expect(mockCancelMutate).toHaveBeenCalledWith({ id: 'b1' }, expect.any(Object))
  })

  it('MASTER: complete is gated behind confirm', () => {
    render(
      <ChatBookingActions booking={{ ...base, status: 'CLIENT_ARRIVED' }} viewerRole="MASTER" onNavigateAway={noop} onOpenReview={noop} />,
      { wrapper },
    )
    fireEvent.click(screen.getByTestId('chat-action-complete'))
    expect(mockCompleteMutate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('chat-complete-confirm'))
    expect(mockCompleteMutate).toHaveBeenCalledWith('b1', expect.any(Object))
  })

  it('does not show client-only actions to a MASTER', () => {
    render(
      <ChatBookingActions booking={{ ...base, status: 'COMPLETED', canBookAgain: true, canReview: true, canCancel: true }} viewerRole="MASTER" onNavigateAway={noop} onOpenReview={noop} />,
      { wrapper },
    )
    expect(screen.queryByTestId('chat-action-rebook')).toBeNull()
    expect(screen.queryByTestId('chat-action-review')).toBeNull()
    expect(screen.queryByTestId('chat-action-cancel')).toBeNull()
  })
})
