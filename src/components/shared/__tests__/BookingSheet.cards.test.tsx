import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { MasterProfile, SavedPaymentMethod } from '@/types/api'

vi.mock('@/lib/payments-enabled', () => ({ isPaymentsEnabled: () => true }))

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

const mockCreateBooking = vi.fn()
vi.mock('@/hooks/useBookings', () => ({
  useCreateBooking: () => ({
    mutateAsync: mockCreateBooking,
    isPending: false,
  }),
}))

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({
    state: 'idle',
    redirectToPayment: vi.fn(() => true),
  }),
}))

const mockCards: SavedPaymentMethod[] = [
  {
    id: 'card-1',
    paymentMethodType: 'BANK_CARD',
    cardType: 'Visa',
    cardLast4: '4242',
    cardExpiryMonth: 12,
    cardExpiryYear: 2030,
    isDefault: true,
    createdAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'card-2',
    paymentMethodType: 'BANK_CARD',
    cardType: 'MasterCard',
    cardLast4: '5555',
    cardExpiryMonth: 6,
    cardExpiryYear: 2028,
    isDefault: false,
    createdAt: '2024-02-01T00:00:00Z',
  },
]

let returnCards: SavedPaymentMethod[] = []
vi.mock('@/hooks/useCards', () => ({
  useCards: () => ({ data: returnCards, isLoading: false }),
}))

vi.mock('@/lib/device-id', () => ({
  getDeviceId: () => 'test-device-id',
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: true }),
}))

vi.mock('@/hooks/useMasters', () => ({
  useMasterSlots: () => ({
    data: [{ startsAt: '2099-06-01T10:00:00Z', endsAt: '2099-06-01T11:00:00Z' }],
    isLoading: false,
  }),
}))

vi.mock('@/hooks/usePublicAvailability', () => ({
  usePublicAvailability: () => ({ data: [] }),
}))

vi.mock('@/hooks/useBookingIntent', () => ({
  useBookingIntent: () => ({ trackIntent: vi.fn(), dismissIntent: vi.fn(), clearRef: vi.fn() }),
}))

vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: false }),
}))

vi.mock('@/lib/motion', () => ({
  stepEnter: () => ({ className: '' }),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

vi.mock('@/lib/focus', () => ({ restoreFocus: vi.fn() }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('@/lib/haptics', () => ({ hapticSuccess: vi.fn() }))

import { BookingSheet } from '../BookingSheet'

const master: MasterProfile = {
  id: 'm1',
  userId: 'u1',
  addressVerification: 'VERIFIED',
  displayName: 'Анна',
  city: 'Москва',
  timezone: 'Europe/Moscow',
  cancellationWindowHours: 0,
  active: true,
  badges: [],
  services: [
    { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 2000, active: true, sortOrder: 0, autoConfirm: false, variants: [], hasIntakeForm: false },
  ],
  schedule: [],
  portfolio: [],
  reviewCount: 0,
  createdAt: '2024-01-01T00:00:00Z',
  profileCompleteness: 50,
  bufferMinutes: 0,
  onVacation: false,
  favoritesCount: 0, profileType: 'INDIVIDUAL',
  minAdvanceMinutes: 60,
  maxAdvanceDays: 60,
  precisionLevel: 'NONE',
  innMasked: '',
  innVerified: false,
  taxStatus: 'NOT_SET',
}

function renderSheet() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(BookingSheet, {
        master,
        open: true,
        onOpenChange: vi.fn(),
        initialServiceId: 's1',
      }),
    ),
  )
}

// Navigate to confirm step: service pre-selected via initialServiceId → date → slot → confirm
async function navigateToConfirm() {
  renderSheet()
  // Click a calendar day
  await waitFor(() => {
    const btn =
      screen.queryByTestId('booking-date-selected') ??
      screen.queryAllByRole('button').find(
        (b) => !b.hasAttribute('disabled') && /^\d+$/.test(b.textContent ?? ''),
      )
    if (btn) fireEvent.click(btn)
  })
  // Wait for slots to appear
  await waitFor(() => {
    expect(screen.getAllByTestId('booking-slot-btn').length).toBeGreaterThan(0)
  })
  // Click first slot
  fireEvent.click(screen.getAllByTestId('booking-slot-btn')[0]!)
  // Wait for confirm step
  await waitFor(() => {
    expect(screen.getByTestId('booking-confirm-btn')).toBeInTheDocument()
  })
  // ЗоЗПП ст.10 + 152-ФЗ third-party-transfer consent gate.
  const consent = screen.queryByTestId('booking-transfer-consent')
  if (consent) fireEvent.click(consent)
}

describe('BookingSheet — saved cards integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    returnCards = []
  })

  it('shows save-card checkbox when no saved cards exist', async () => {
    returnCards = []
    await navigateToConfirm()
    expect(screen.getByText('Сохранить карту для быстрой оплаты')).toBeInTheDocument()
  })

  it('save-card checkbox is NOT pre-checked (152-ФЗ)', async () => {
    returnCards = []
    await navigateToConfirm()
    // Multiple checkboxes now (save-card + transfer-consent); pick the
    // save-card one explicitly via its accessible label.
    const checkbox = screen.getByRole('checkbox', { name: /Сохранить карту/i })
    expect(checkbox).not.toBeChecked()
  })

  it('shows CardSelector when saved cards exist', async () => {
    returnCards = mockCards
    await navigateToConfirm()
    expect(screen.getByText(/Visa \*4242/)).toBeInTheDocument()
    expect(screen.getByText(/MasterCard \*5555/)).toBeInTheDocument()
    expect(screen.getByText('Новая карта')).toBeInTheDocument()
  })

  it('passes savedPaymentMethodId when saved card selected', async () => {
    returnCards = mockCards
    mockCreateBooking.mockResolvedValue({ data: { data: { id: 'b1', autopayCompleted: true } } })
    await navigateToConfirm()

    // Select card-1
    const cardLabels = screen.getAllByRole('radio')
    fireEvent.click(cardLabels[0]!) // first saved card

    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockCreateBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          savedPaymentMethodId: 'card-1',
          deviceId: 'test-device-id',
        }),
      )
    })
  })

  it('skips redirect when autopayCompleted=true', async () => {
    returnCards = mockCards
    mockCreateBooking.mockResolvedValue({
      data: { data: { id: 'b1', autopayCompleted: true, depositConfirmationUrl: null } },
    })
    await navigateToConfirm()

    fireEvent.click(screen.getAllByRole('radio')[0]!)
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(screen.getByTestId('booking-done')).toBeInTheDocument()
    })
  })

  it('passes savePaymentMethod when checkbox checked with new card', async () => {
    returnCards = []
    mockCreateBooking.mockResolvedValue({
      data: { data: { id: 'b1', depositConfirmationUrl: 'https://securepay.tinkoff.ru/pay' } },
    })
    await navigateToConfirm()

    // Multiple checkboxes now (save-card + transfer-consent); pick the
    // save-card one explicitly via its accessible label.
    const checkbox = screen.getByRole('checkbox', { name: /Сохранить карту/i })
    fireEvent.click(checkbox)

    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockCreateBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          savePaymentMethod: true,
          deviceId: 'test-device-id',
        }),
      )
    })
  })
})
