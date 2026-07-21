import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { MasterProfile } from '@/types/api'
import { useAuthStore } from '@/stores/auth'

const mockMutateAsync = vi.fn()
const mockRedirectToPayment = vi.fn()
let mockPayState = 'idle'

vi.mock('@/hooks/useMasters', () => ({
  useMasterSlots: () => ({
    data: [
      { startsAt: '2099-03-15T10:00:00Z', endsAt: '2099-03-15T11:00:00Z' },
      { startsAt: '2099-03-15T11:00:00Z', endsAt: '2099-03-15T12:00:00Z' },
    ],
    isLoading: false,
  }),
  useNextSlot: () => ({ data: null }),
}))

vi.mock('@/hooks/useBookings', () => ({
  useCreateBooking: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}))

let mockCanSelectPaymentMode = false
vi.mock('@/lib/features', () => ({
  isFullCardEnabled: () => false,
  canSelectPaymentMode: () => mockCanSelectPaymentMode,
  getDefaultPaymentMode: () => 'DEPOSIT_PLUS_CASH' as const,
  isWaitlistEnabled: () => false,
  isReferralEnabled: () => false,
}))

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({
    state: mockPayState,
    redirectToPayment: mockRedirectToPayment,
  }),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/payments-enabled', () => ({
  isPaymentsEnabled: () => true,
}))

vi.mock('@/lib/haptics', () => ({
  hapticSuccess: vi.fn(),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/hooks/usePublicAvailability', () => ({
  usePublicAvailability: () => ({ data: undefined }),
}))

vi.mock('@/hooks/useCards', () => ({
  useCards: () => ({ data: [], isLoading: false }),
}))

vi.mock('@/hooks/useBookingIntent', () => ({
  useBookingIntent: () => ({
    trackIntent: vi.fn(),
    dismissIntent: vi.fn(),
    clearRef: vi.fn(),
  }),
}))

vi.mock('@/lib/motion', () => ({
  stepEnter: () => ({ className: '' }),
}))

import { BookingSheet } from '../BookingSheet'
import { toast } from 'sonner'

const master: MasterProfile = {
  id: 'm1',
  userId: 'u1',
  addressVerification: 'VERIFIED',
  displayName: 'Анна',
  city: 'Екатеринбург',
  active: true,
  cancellationWindowHours: 24,
  timezone: 'UTC',
  reviewCount: 0,
  services: [
    { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false, variants: [], hasIntakeForm: false },
    { id: 's2', title: 'Педикюр', price: 2000, durationMinutes: 90, active: true, sortOrder: 1, autoConfirm: false, variants: [], hasIntakeForm: false },
    { id: 's3', title: 'Скрытая', price: 500, durationMinutes: 30, active: false, sortOrder: 2, autoConfirm: false, variants: [], hasIntakeForm: false },
  ],
  schedule: [],
  portfolio: [],
  createdAt: '2024-01-01T00:00:00Z',
  badges: [],
  profileCompleteness: 80,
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

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

function renderSheet(props: Partial<Parameters<typeof BookingSheet>[0]> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const sheetProps = { master, open: true, onOpenChange: vi.fn(), ...props }
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(BookingSheet, sheetProps as Parameters<typeof BookingSheet>[0]),
    ),
  )
}

/** Click any available calendar day and wait for slot step */
async function clickCalendarDay() {
  await waitFor(() => {
    const btn =
      screen.queryByTestId('booking-date-selected') ??
      screen.queryAllByRole('button').find(
        (b) => !b.hasAttribute('disabled') && /^\d+$/.test(b.textContent ?? ''),
      )
    if (btn) fireEvent.click(btn)
  })
}

/** Navigate to slot step (start from date step) */
async function goToSlot() {
  await clickCalendarDay()
  await waitFor(() => {
    expect(screen.getAllByTestId('booking-slot-btn').length).toBeGreaterThan(0)
  })
}

/** Navigate to confirm step */
async function goToConfirm() {
  await goToSlot()
  const slotBtns = screen.getAllByTestId('booking-slot-btn')
  fireEvent.click(slotBtns[0]!)
  await waitFor(() => {
    expect(screen.getByTestId('booking-confirm-btn')).toBeInTheDocument()
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockPayState = 'idle'
  mockCanSelectPaymentMode = false
  // Must set isAuthenticated explicitly because the getter doesn't survive Object.assign in zustand set()
  useAuthStore.setState({ accessToken: 'token', user: null, isAuthenticated: true } as never)
})

describe('BookingSheet', () => {
  it('renders active services only', async () => {
    // Service step is removed; with initialServiceId the component starts on date step.
    // Inactive service should never appear anywhere in the booking flow.
    renderSheet({ initialServiceId: 's1' })
    await waitFor(() => {
      expect(screen.queryByText('Скрытая')).not.toBeInTheDocument()
    })
  })

  it('shows service prices and durations', async () => {
    // Navigate to confirm step to verify service details are shown
    renderSheet({ initialServiceId: 's1' })
    await goToConfirm()
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    // Price shown in receipt card
    expect(screen.getAllByText(/1[\s\u00a0]?500/).length).toBeGreaterThan(0)
  })

  it('step 1 title is "Выберите услугу"', () => {
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })
    expect(screen.getByText('Выберите услугу')).toBeInTheDocument()
  })

  it('navigates to date step after selecting service', async () => {
    renderSheet({ initialServiceId: 's1' })
    // With initialServiceId, component starts directly on the merged date+time step.
    await waitFor(() => {
      expect(screen.getByText('Выберите дату и время')).toBeInTheDocument()
    })
  })

  it('navigates to slot step from date', async () => {
    renderSheet({ initialServiceId: 's1' })
    await clickCalendarDay()
    await waitFor(() => {
      expect(screen.getByText('Выберите время')).toBeInTheDocument()
    })
  })

  it('shows available time slots', async () => {
    renderSheet({ initialServiceId: 's1' })
    await goToSlot()
    const buttons = screen.getAllByTestId('booking-slot-btn')
    expect(buttons.length).toBeGreaterThan(0)
  })

  it('full flow: service → date → slot → confirm', async () => {
    renderSheet({ initialServiceId: 's1' })

    // Navigate through date → slot → confirm
    await goToConfirm()

    // Confirm page should show
    expect(screen.getByText('Подтверждение')).toBeInTheDocument()
    // Master name now appears both in receipt card and the ЗоЗПП ст.10
    // disclosure block — assert at least one match.
    expect(screen.getAllByText(/Анна/).length).toBeGreaterThan(0)
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getAllByText(/1[\s\u00a0]?500/).length).toBeGreaterThan(0)
  })

  it('anonymous slot-pick bounces to auth and never creates a booking', async () => {
    // The core security property of the merged flow: anon browses date+slots, but picking a time
    // closes the sheet (→ auth) WITHOUT reaching confirm or calling createBooking.
    useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false } as never)
    const onOpenChange = vi.fn()
    renderSheet({ initialServiceId: 's1', onOpenChange })

    await clickCalendarDay()
    await waitFor(() => expect(screen.getAllByTestId('booking-slot-btn').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByTestId('booking-slot-btn')[0]!)

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(mockMutateAsync).not.toHaveBeenCalled()
    expect(screen.queryByTestId('booking-confirm-btn')).not.toBeInTheDocument()
  })

  it('confirm button calls createBooking', async () => {
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalled()
    })
  })

  it('shows cancellation policy on confirm step', async () => {
    renderSheet({ initialServiceId: 's1' })
    await goToConfirm()
    expect(screen.getByText('Бесплатная отмена за 24 ч до записи')).toBeInTheDocument()
  })

  it('shows "any time" cancellation policy when window is 0', async () => {
    const zeroWindow: MasterProfile = { ...master, cancellationWindowHours: 0 }
    renderSheet({ master: zeroWindow, initialServiceId: 's1' })
    await goToConfirm()
    expect(screen.getByText('Бесплатная отмена в любое время')).toBeInTheDocument()
  })

  it('shows success step after booking', async () => {
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(screen.getAllByText('Запись создана!').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('displays slot times in master timezone', async () => {
    // Mock slots: 2099-03-15T10:00:00Z → in Europe/Moscow (UTC+3) = 13:00
    const moscowMaster: MasterProfile = { ...master, timezone: 'Europe/Moscow' }
    renderSheet({ master: moscowMaster, initialServiceId: 's1' })

    await goToSlot()

    // 10:00 UTC = 13:00 Moscow
    expect(screen.getByText('13:00')).toBeInTheDocument()
    // 11:00 UTC = 14:00 Moscow
    expect(screen.getByText('14:00')).toBeInTheDocument()
  })

  it('displays slot times in UTC when master timezone is UTC', async () => {
    renderSheet({ initialServiceId: 's1' })

    await goToSlot()

    expect(screen.getByText('10:00')).toBeInTheDocument()
    expect(screen.getByText('11:00')).toBeInTheDocument()
  })

  it('calls redirectToPayment when booking has depositConfirmationUrl', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { id: 'b1', depositConfirmationUrl: 'https://securepay.tinkoff.ru/pay' } } })
    mockRedirectToPayment.mockReturnValue(true)
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockRedirectToPayment).toHaveBeenCalled()
    })
    // navigating away — done step should NOT be shown
    expect(screen.queryAllByText('Запись создана!')).toHaveLength(0)
  })

  it('shows error toast and fallback to done step when redirect is blocked', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { id: 'b1', depositConfirmationUrl: 'https://evil.com/pay' } } })
    mockRedirectToPayment.mockReturnValue(false)
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Ошибка платёжного шлюза. Обратитесь в поддержку.')
    })
    expect(screen.getAllByText('Запись создана!').length).toBeGreaterThanOrEqual(1)
  })

  it('confirm button shows "Перенаправляем..." and is disabled when payState is redirecting', async () => {
    mockPayState = 'redirecting'
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()

    const btn = screen.getByText('Перенаправляем...')
    expect(btn.closest('button')).toBeDisabled()
  })

  // --- Payment breakdown ---

  it('shows deposit+cash breakdown on confirm step (flag off)', async () => {
    renderSheet({ initialServiceId: 's1' })
    await goToConfirm()

    // Switch to DEPOSIT_PLUS_CASH to verify the breakdown values
    fireEvent.click(screen.getByTestId('payment-mode-deposit-cash'))

    await waitFor(() => {
      const breakdown = screen.getByTestId('payment-breakdown')
      expect(breakdown).toHaveTextContent('300') // 20% of 1500
      expect(breakdown).toHaveTextContent('предоплата')
      expect(breakdown).toHaveTextContent('1200') // 80% of 1500
    })
  })

  it('hides payment mode selector when flag is off', async () => {
    renderSheet({ initialServiceId: 's1' })
    await goToConfirm()
    expect(screen.queryByTestId('payment-mode-selector')).not.toBeInTheDocument()
  })

  it('shows payment mode selector when flag is on', async () => {
    mockCanSelectPaymentMode = true
    renderSheet({ initialServiceId: 's1' })
    await goToConfirm()
    // Both payment mode buttons are rendered when flag is on
    expect(screen.getByTestId('payment-mode-full-card')).toBeInTheDocument()
    expect(screen.getByTestId('payment-mode-deposit-cash')).toBeInTheDocument()
  })

  it('sends default paymentMode in payload when canSelectPaymentMode is off', async () => {
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ paymentMode: 'DEPOSIT_PLUS_CASH' })
      )
    })
  })

  it('sends paymentMode in payload when flag is on', async () => {
    mockCanSelectPaymentMode = true
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ paymentMode: expect.any(String) })
      )
    })
  })

  it('sends FULL_CARD when selected in mode selector', async () => {
    mockCanSelectPaymentMode = true
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    const user = userEvent.setup()
    renderSheet({ initialServiceId: 's1' })

    await goToConfirm()

    // Switch to FULL_CARD (already default, but click to confirm)
    await user.click(screen.getByTestId('payment-mode-full-card'))
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ paymentMode: 'FULL_CARD' })
      )
    })
  })
})
