import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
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

import { BookingSheet } from '../BookingSheet'
import { toast } from 'sonner'

const master: MasterProfile = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  city: 'Екатеринбург',
  active: true,
  cancellationWindowHours: 24,
  timezone: 'UTC',
  reviewCount: 0,
  premium: false,
  services: [
    { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false },
    { id: 's2', title: 'Педикюр', price: 2000, durationMinutes: 90, active: true, sortOrder: 1, autoConfirm: false },
    { id: 's3', title: 'Скрытая', price: 500, durationMinutes: 30, active: false, sortOrder: 2, autoConfirm: false },
  ],
  schedule: [],
  portfolio: [],
  createdAt: '2024-01-01T00:00:00Z',
  badges: [],
  profileCompleteness: 80,
  bufferMinutes: 0,
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockPayState = 'idle'
  mockCanSelectPaymentMode = false
  // Must set isAuthenticated explicitly because the getter doesn't survive Object.assign in zustand set()
  useAuthStore.setState({ accessToken: 'token', user: null, refreshToken: 'rt', isAuthenticated: true } as never)
})

describe('BookingSheet', () => {
  it('renders active services only', () => {
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('Педикюр')).toBeInTheDocument()
    expect(screen.queryByText('Скрытая')).not.toBeInTheDocument()
  })

  it('shows service prices and durations', () => {
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })
    expect(screen.getByText('1500 ₽')).toBeInTheDocument()
    expect(screen.getByText('60 мин')).toBeInTheDocument()
  })

  it('step 1 title is "Выберите услугу"', () => {
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })
    expect(screen.getByText('Выберите услугу')).toBeInTheDocument()
  })

  it('navigates to date step after selecting service', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    expect(screen.getByText('Выберите дату')).toBeInTheDocument()
  })

  it('navigates to slot step from date', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    expect(screen.getByText('Выберите время')).toBeInTheDocument()
  })

  it('shows available time slots', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))

    // Slots should display formatted times
    await waitFor(() => {
      const buttons = screen.getAllByRole('button')
      expect(buttons.length).toBeGreaterThan(0)
    })
  })

  it('full flow: service → date → slot → confirm', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    // Step 1: Select service
    await user.click(screen.getByText('Маникюр'))

    // Step 2: Select date (click "Выбрать время")
    await user.click(screen.getByText('Выбрать время'))

    // Step 3: Select slot (click first time button)
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) {
      await user.click(timeButtons[0])
    }

    // Step 4: Confirm page should show
    expect(screen.getByText('Подтверждение')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('1500 ₽')).toBeInTheDocument()
  })

  it('confirm button calls createBooking', async () => {
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    // Navigate to confirm
    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    // Click confirm
    await user.click(screen.getByText('Подтвердить запись'))
    expect(mockMutateAsync).toHaveBeenCalled()
  })

  it('shows cancellation policy on confirm step', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    expect(screen.getByText('Бесплатная отмена за 24ч до записи')).toBeInTheDocument()
  })

  it('shows "any time" cancellation policy when window is 0', async () => {
    const zeroWindow: MasterProfile = { ...master, cancellationWindowHours: 0 }
    const user = userEvent.setup()
    render(<BookingSheet master={zeroWindow} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    expect(screen.getByText('Бесплатная отмена в любое время')).toBeInTheDocument()
  })

  it('shows success step after booking', async () => {
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])
    await user.click(screen.getByText('Подтвердить запись'))

    await waitFor(() => {
      expect(screen.getAllByText('Запись создана!').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('displays slot times in master timezone', async () => {
    // Mock slots: 2099-03-15T10:00:00Z → in Europe/Moscow (UTC+3) = 13:00
    const moscowMaster: MasterProfile = { ...master, timezone: 'Europe/Moscow' }
    const user = userEvent.setup()
    render(<BookingSheet master={moscowMaster} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))

    // 10:00 UTC = 13:00 Moscow
    expect(screen.getByText('13:00')).toBeInTheDocument()
    // 11:00 UTC = 14:00 Moscow
    expect(screen.getByText('14:00')).toBeInTheDocument()
  })

  it('displays slot times in UTC when master timezone is UTC', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))

    expect(screen.getByText('10:00')).toBeInTheDocument()
    expect(screen.getByText('11:00')).toBeInTheDocument()
  })

  it('calls redirectToPayment when booking has depositConfirmationUrl', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { id: 'b1', depositConfirmationUrl: 'https://securepay.tinkoff.ru/pay' } } })
    mockRedirectToPayment.mockReturnValue(true)
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])
    await user.click(screen.getByText('Подтвердить запись'))

    await waitFor(() => {
      expect(mockRedirectToPayment).toHaveBeenCalled()
    })
    // navigating away — done step should NOT be shown
    expect(screen.queryAllByText('Запись создана!')).toHaveLength(0)
  })

  it('shows error toast and fallback to done step when redirect is blocked', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { id: 'b1', depositConfirmationUrl: 'https://evil.com/pay' } } })
    mockRedirectToPayment.mockReturnValue(false)
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])
    await user.click(screen.getByText('Подтвердить запись'))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Ошибка платёжного шлюза. Обратитесь в поддержку.')
    })
    expect(screen.getAllByText('Запись создана!').length).toBeGreaterThanOrEqual(1)
  })

  it('confirm button shows "Перенаправляем..." and is disabled when payState is redirecting', async () => {
    mockPayState = 'redirecting'
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    const btn = screen.getByText('Перенаправляем...')
    expect(btn.closest('button')).toBeDisabled()
  })

  // --- Payment breakdown ---

  it('shows deposit+cash breakdown on confirm step (flag off)', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    const breakdown = screen.getByTestId('payment-breakdown')
    expect(breakdown).toHaveTextContent('300') // 20% of 1500
    expect(breakdown).toHaveTextContent('предоплата')
    expect(breakdown).toHaveTextContent('1200') // 80% of 1500
  })

  it('hides payment mode selector when flag is off', async () => {
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    expect(screen.queryByTestId('payment-mode-selector')).not.toBeInTheDocument()
  })

  it('shows payment mode selector when flag is on', async () => {
    mockCanSelectPaymentMode = true
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    expect(screen.getByTestId('payment-mode-selector')).toBeInTheDocument()
  })

  it('does not send paymentMode in payload when flag is off', async () => {
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])
    await user.click(screen.getByText('Подтвердить запись'))

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.not.objectContaining({ paymentMode: expect.anything() })
    )
  })

  it('sends paymentMode in payload when flag is on', async () => {
    mockCanSelectPaymentMode = true
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])
    await user.click(screen.getByText('Подтвердить запись'))

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMode: 'DEPOSIT_PLUS_CASH' })
    )
  })

  it('sends FULL_CARD when selected in mode selector', async () => {
    mockCanSelectPaymentMode = true
    mockMutateAsync.mockResolvedValue({ data: { success: true } })
    const user = userEvent.setup()
    render(<BookingSheet master={master} open={true} onOpenChange={() => {}} />, { wrapper })

    await user.click(screen.getByText('Маникюр'))
    await user.click(screen.getByText('Выбрать время'))
    const timeButtons = screen.getAllByRole('button').filter(b =>
      /^\d{2}:\d{2}$/.test(b.textContent ?? '')
    )
    if (timeButtons.length > 0) await user.click(timeButtons[0])

    // Switch to FULL_CARD
    await user.click(screen.getByTestId('payment-mode-full-card'))
    await user.click(screen.getByText('Подтвердить запись'))

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMode: 'FULL_CARD' })
    )
  })
})
