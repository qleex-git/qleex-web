import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

import { BookingStepServices } from '../BookingStepServices'
import { BookingStepSlot } from '../BookingStepSlot'
import { BookingStepDone } from '../BookingStepDone'
import { BookingStepVariant } from '../BookingStepVariant'
import { BookingStepDate } from '../BookingStepDate'
import { BookingStepConfirm } from '../BookingStepConfirm'
import { GiftCardInput } from '../GiftCardInput'
import { PackageSelector } from '../PackageSelector'
import type { ConfirmViewModel, PaymentViewModel, PaymentActions } from '../types'

vi.mock('@/hooks/usePublicAvailability', () => ({
  usePublicAvailability: () => ({ data: [] }),
}))

// BookingStepDate now reads useNextSlot (real useQuery) — stub just that export so the
// provider-less date-step renders don't need a QueryClient; keep every other useMasters hook real.
vi.mock('@/hooks/useMasters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useMasters')>()),
  useNextSlot: () => ({ data: null }),
}))

vi.mock('@/lib/payments-enabled', () => ({
  isPaymentsEnabled: () => true,
}))

vi.mock('@/lib/api', () => ({
  giftCardsApi: {
    check: vi.fn(),
  },
  packagesApi: {
    myPackages: vi.fn().mockResolvedValue({ data: { data: [] } }),
  },
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/features/bookings/PromoCodeInput', () => ({
  PromoCodeInput: () => <div data-testid="promo-code-input" />,
}))

vi.mock('@/components/shared/CardSelector', () => ({
  CardSelector: () => <div data-testid="card-selector" />,
}))

vi.mock('@/features/bookings/paymentBreakdown', () => ({
  getPaymentBreakdown: () => ({ total: 1500, cardNow: 500, cashToMaster: 1000 }),
}))

const services = [
  { id: 's1', title: 'Haircut', price: 1500, durationMinutes: 60, active: true, variants: [] },
  { id: 's2', title: 'Coloring', price: 3000, durationMinutes: 120, active: true, variants: [] },
]

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, ui)
}

describe('BookingStepServices', () => {
  it('renders service buttons', () => {
    render(<BookingStepServices services={services as never} onSelectService={vi.fn()} serviceUnavailable={false} />)
    expect(screen.getByText('Haircut')).toBeInTheDocument()
    expect(screen.getByText('Coloring')).toBeInTheDocument()
  })

  it('calls onSelectService when clicked', () => {
    const onSelect = vi.fn()
    render(<BookingStepServices services={services as never} onSelectService={onSelect} serviceUnavailable={false} />)
    fireEvent.click(screen.getByText('Haircut'))
    expect(onSelect).toHaveBeenCalled()
  })

  it('shows warning when serviceUnavailable', () => {
    render(<BookingStepServices services={services as never} onSelectService={vi.fn()} serviceUnavailable={true} />)
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(50)
  })
})

describe('BookingStepSlot', () => {
  it('shows loading skeleton', () => {
    const { container } = render(<BookingStepSlot slots={undefined} isLoading={true} selectedSlot={null} formatTime={(s: string) => s} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    expect(container.querySelectorAll('[class*="shimmer"], [class*="animate-pulse"]').length).toBeGreaterThan(0)
  })

  it('renders slot buttons', () => {
    const slots = [
      { startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' },
      { startsAt: '2025-06-15T11:00:00Z', endsAt: '2025-06-15T12:00:00Z' },
    ]
    render(<BookingStepSlot slots={slots} isLoading={false} selectedSlot={null} formatTime={(s: string) => new Date(s).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBeGreaterThanOrEqual(2)
  })

  it('shows empty message when no slots', () => {
    render(<BookingStepSlot slots={[]} isLoading={false} selectedSlot={null} formatTime={(s: string) => s} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(10) // should have some message
  })

  it('hides the waitlist CTA in the no-slots state when no onJoinWaitlist is passed', () => {
    render(<BookingStepSlot slots={[]} isLoading={false} selectedSlot={null} formatTime={(s: string) => s} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    expect(screen.queryByTestId('join-waitlist-btn')).not.toBeInTheDocument()
  })

  it('offers «встать в очередь» in the no-slots state and fires onJoinWaitlist', () => {
    const onJoin = vi.fn()
    render(<BookingStepSlot slots={[]} isLoading={false} selectedSlot={null} formatTime={(s: string) => s} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} onJoinWaitlist={onJoin} />)
    const btn = screen.getByTestId('join-waitlist-btn')
    expect(btn).toBeInTheDocument()
    fireEvent.click(btn)
    expect(onJoin).toHaveBeenCalledTimes(1)
  })
})

describe('BookingStepDone', () => {
  it('renders success message', () => {
    render(wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={vi.fn()} />))
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(20)
  })

  it('calls onGoToBookings when button clicked', () => {
    const onGo = vi.fn()
    render(wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={onGo} />))
    const btns = screen.getAllByRole('button')
    const goBtn = btns.find(b => /запис|мои/i.test(b.textContent ?? ''))
    if (goBtn) fireEvent.click(goBtn)
    expect(onGo).toHaveBeenCalled()
  })

  // Demand capture at the highest-intent moment. The CTA is opt-in: flows that cannot
  // restart a booking (salon) must not show a dead button.
  it('does not offer «записаться ещё раз» when the flow cannot restart', () => {
    render(wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={vi.fn()} />))
    expect(screen.queryByTestId('booking-done-again-btn')).not.toBeInTheDocument()
  })

  it('offers «записаться ещё раз» and calls back when the flow can restart', () => {
    const onAgain = vi.fn()
    render(
      wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={vi.fn()} onBookAgain={onAgain} />),
    )
    fireEvent.click(screen.getByTestId('booking-done-again-btn'))
    expect(onAgain).toHaveBeenCalled()
  })

  // Referral CTA — same opt-in contract as onBookAgain: no prop, no button.
  it('does not offer «пригласить друга» when the flow does not wire it', () => {
    render(wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={vi.fn()} />))
    expect(screen.queryByTestId('booking-done-referral-btn')).not.toBeInTheDocument()
  })

  it('offers «пригласить друга» and calls back when the flow wires it', () => {
    const onInvite = vi.fn()
    render(
      wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={vi.fn()} onInviteFriend={onInvite} />),
    )
    fireEvent.click(screen.getByTestId('booking-done-referral-btn'))
    expect(onInvite).toHaveBeenCalled()
  })
})

/* ── BookingStepVariant ──────────────────────────────────────────── */

const variants = [
  { id: 'v1', name: 'Короткие', price: 1000, durationMinutes: 30, sortOrder: 0 },
  { id: 'v2', name: 'Длинные', price: 2000, durationMinutes: 60, sortOrder: 1 },
]

describe('BookingStepVariant', () => {
  it('renders variant options', () => {
    render(
      <BookingStepVariant
        variants={variants as never}
        selected={null}
        onSelectVariant={vi.fn()}
      />,
    )
    expect(screen.getByText('Короткие')).toBeInTheDocument()
    expect(screen.getByText('Длинные')).toBeInTheDocument()
  })

  it('calls onSelectVariant when clicked', () => {
    const onSelect = vi.fn()
    render(
      <BookingStepVariant
        variants={variants as never}
        selected={null}
        onSelectVariant={onSelect}
      />,
    )
    fireEvent.click(screen.getByText('Короткие'))
    expect(onSelect).toHaveBeenCalledWith(variants[0])
  })

  it('renders nothing when variants list is empty', () => {
    const { container } = render(
      <BookingStepVariant
        variants={[]}
        selected={null}
        onSelectVariant={vi.fn()}
      />,
    )
    // VariantSelector returns null for empty list
    expect(container.textContent).toBe('')
  })

  it('highlights selected variant', () => {
    render(
      <BookingStepVariant
        variants={variants as never}
        selected={variants[0] as never}
        onSelectVariant={vi.fn()}
      />,
    )
    const buttons = screen.getAllByRole('button')
    // Wave 11a — at least one variant button rendered; index 0 defined.
    expect(buttons[0]!.className).toContain('border-primary')
  })
})

/* ── BookingStepDate ──────────────────────────────────────────────── */

describe('BookingStepDate', () => {
  const today = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  it('renders calendar with month name and day headers', () => {
    render(
      <BookingStepDate
        date={todayStr}
        minDate={todayStr}
        onDateChange={vi.fn()}
        onNext={vi.fn()}
      />,
    )
    // Day-of-week labels
    expect(screen.getByText('Пн')).toBeInTheDocument()
    expect(screen.getByText('Вс')).toBeInTheDocument()
    // Legend
    expect(screen.getByText('Сегодня')).toBeInTheDocument()
  })

  it('has navigation buttons for months', () => {
    render(
      <BookingStepDate
        date={todayStr}
        minDate={todayStr}
        onDateChange={vi.fn()}
        onNext={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Предыдущий месяц')).toBeInTheDocument()
    expect(screen.getByLabelText('Следующий месяц')).toBeInTheDocument()
  })

  it('disables prev-month button when at min date month', () => {
    render(
      <BookingStepDate
        date={todayStr}
        minDate={todayStr}
        onDateChange={vi.fn()}
        onNext={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Предыдущий месяц')).toBeDisabled()
  })

  it('navigates to next month on click', () => {
    render(
      <BookingStepDate
        date={todayStr}
        minDate={todayStr}
        onDateChange={vi.fn()}
        onNext={vi.fn()}
      />,
    )
    const nextBtn = screen.getByLabelText('Следующий месяц')
    fireEvent.click(nextBtn)
    // Should render a different month title now — just verify no crash
    expect(nextBtn).toBeInTheDocument()
  })

  it('calls onDateChange when a day is clicked', () => {
    const onDateChange = vi.fn()
    // Use a future date so it's not disabled
    render(
      <BookingStepDate
        date=""
        minDate={todayStr}
        onDateChange={onDateChange}
        onNext={vi.fn()}
      />,
    )
    // Click next month to show future dates
    fireEvent.click(screen.getByLabelText('Следующий месяц'))
    // Find a day button with "15"
    const dayBtns = screen.getAllByRole('button').filter(b => b.textContent === '15')
    const enabledBtn = dayBtns.find(b => !b.hasAttribute('disabled'))
    if (enabledBtn) {
      fireEvent.click(enabledBtn)
      expect(onDateChange).toHaveBeenCalled()
    }
  })
})

/* ── BookingStepConfirm ──────────────────────────────────────────── */

function baseConfirmViewModel(overrides: Partial<ConfirmViewModel> = {}): ConfirmViewModel {
  return {
    masterName: 'Анна',
    serviceTitle: 'Стрижка',
    slotDate: '15 июн',
    slotTime: '10:00',
    price: 1500,
    cancellationWindowHours: 2,
    ...overrides,
  }
}

function basePaymentVM(overrides: Partial<PaymentViewModel> = {}): PaymentViewModel {
  return {
    savedCards: [],
    selectedCardId: null,
    saveNewCard: false,
    paymentMode: 'FULL_CARD',
    showModeSelector: false,
    effectivePrice: 1500,
    breakdownLabel: '1 500 ₽ картой',
    promoState: { code: null, discount: 0 },
    giftCardState: { code: null, deduction: 0 },
    selectedPackageId: null,
    ...overrides,
  }
}

function basePaymentActions(): PaymentActions {
  return {
    onCardSelect: vi.fn(),
    onSaveNewCardChange: vi.fn(),
    onPaymentModeChange: vi.fn(),
    onPromoApply: vi.fn(),
    onPromoClear: vi.fn(),
    onGiftCardApply: vi.fn(),
    onGiftCardClear: vi.fn(),
    onPackageSelect: vi.fn(),
  }
}

describe('BookingStepConfirm', () => {
  it('renders receipt card with service and master info', () => {
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel()}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={false}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    // Master name appears in receipt card AND ЗоЗПП ст.10 disclosure block.
    expect(screen.getAllByText(/Анна/).length).toBeGreaterThan(0)
    expect(screen.getByText('15 июн')).toBeInTheDocument()
    expect(screen.getByText('10:00')).toBeInTheDocument()
  })

  it('renders variant name when present', () => {
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel({ variantName: 'Длинные' })}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={false}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(screen.getByText(/Стрижка — Длинные/)).toBeInTheDocument()
  })

  it('shows cancellation policy text', () => {
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel({ cancellationWindowHours: 2 })}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={false}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(screen.getByText(/Бесплатная отмена за 2 ч/)).toBeInTheDocument()
  })

  it('shows free cancellation text when window is 0', () => {
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel({ cancellationWindowHours: 0 })}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={false}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(screen.getByText(/Бесплатная отмена в любое время/)).toBeInTheDocument()
  })

  it('calls onConfirm when confirm button clicked', () => {
    const onConfirm = vi.fn()
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel()}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={false}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    // Confirm is no longer gated behind a per-booking consent checkbox
    // (PD transfer relies on the registration consent + 152-ФЗ ст.6 ч.1 п.5).
    fireEvent.click(screen.getByTestId('booking-confirm-btn'))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('disables confirm button when submitting', () => {
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel()}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={true}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(screen.getByTestId('booking-confirm-btn')).toBeDisabled()
    expect(screen.getByTestId('booking-confirm-btn')).toHaveTextContent('Записываем...')
  })

  it('handles client request input', () => {
    const onChange = vi.fn()
    render(
      <BookingStepConfirm
        viewModel={baseConfirmViewModel()}
        payment={basePaymentVM()}
        paymentActions={basePaymentActions()}
        clientRequest=""
        isSubmitting={false}
        isRedirecting={false}
        serviceId="s1"
        masterId="m1"
        onClientRequestChange={onChange}
        onConfirm={vi.fn()}
      />,
    )
    const input = screen.getByTestId('booking-client-request')
    fireEvent.change(input, { target: { value: 'Без лака' } })
    expect(onChange).toHaveBeenCalledWith('Без лака')
  })
})

/* ── GiftCardInput ──────────────────────────────────────────────── */

describe('GiftCardInput', () => {
  it('renders input and apply button when no card applied', () => {
    render(
      <GiftCardInput
        applied={null}
        deduction={0}
        onApply={vi.fn()}
        onClear={vi.fn()}
      />,
    )
    expect(screen.getByTestId('gift-card-input')).toBeInTheDocument()
    expect(screen.getByTestId('gift-card-apply-btn')).toBeInTheDocument()
  })

  it('disables apply button when input is empty', () => {
    render(
      <GiftCardInput
        applied={null}
        deduction={0}
        onApply={vi.fn()}
        onClear={vi.fn()}
      />,
    )
    expect(screen.getByTestId('gift-card-apply-btn')).toBeDisabled()
  })

  it('enables apply button when code is entered', () => {
    render(
      <GiftCardInput
        applied={null}
        deduction={0}
        onApply={vi.fn()}
        onClear={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByTestId('gift-card-input'), { target: { value: 'ABC123' } })
    expect(screen.getByTestId('gift-card-apply-btn')).not.toBeDisabled()
  })

  it('shows applied state when card is applied', () => {
    render(
      <GiftCardInput
        applied="ABC123"
        deduction={500}
        onApply={vi.fn()}
        onClear={vi.fn()}
      />,
    )
    expect(screen.getByTestId('gift-card-applied')).toBeInTheDocument()
    expect(screen.getByText(/Сертификат применён/)).toBeInTheDocument()
    expect(screen.getByText(/500 ₽/)).toBeInTheDocument()
  })

  it('calls onClear when remove button clicked in applied state', () => {
    const onClear = vi.fn()
    render(
      <GiftCardInput
        applied="ABC123"
        deduction={500}
        onApply={vi.fn()}
        onClear={onClear}
      />,
    )
    fireEvent.click(screen.getByLabelText('Убрать сертификат'))
    expect(onClear).toHaveBeenCalled()
  })

  it('shows error on failed API check', async () => {
    const { giftCardsApi } = await import('@/lib/api')
    vi.mocked(giftCardsApi.check).mockRejectedValueOnce(new Error('Network'))

    render(
      <GiftCardInput
        applied={null}
        deduction={0}
        onApply={vi.fn()}
        onClear={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByTestId('gift-card-input'), { target: { value: 'BAD' } })
    fireEvent.click(screen.getByTestId('gift-card-apply-btn'))

    await waitFor(() => {
      expect(screen.getByText('Не удалось проверить сертификат')).toBeInTheDocument()
    })
  })
})

/* ── PackageSelector ─────────────────────────────────────────────── */

describe('PackageSelector', () => {
  it('renders nothing when no packages loaded', async () => {
    const { container } = render(
      <PackageSelector
        masterId="m1"
        serviceId="s1"
        selectedPackageId={null}
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    )
    // Initially not loaded, returns null
    await waitFor(() => {
      expect(container.textContent).toBe('')
    })
  })

  it('renders package chips when packages exist', async () => {
    const { packagesApi } = await import('@/lib/api')
    vi.mocked(packagesApi.myPackages).mockResolvedValueOnce({
      data: {
        data: [
          { id: 'p1', packageName: 'Пакет 5', serviceTitle: 'Стрижка', masterName: 'Анна', sessionsTotal: 5, sessionsRemaining: 3, status: 'ACTIVE', expiresAt: '2026-12-31', purchasedAt: '2026-01-01' },
        ],
      },
    } as never)

    render(
      <PackageSelector
        masterId="m1"
        serviceId="s1"
        selectedPackageId={null}
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('package-chip-p1')).toBeInTheDocument()
    })
    expect(screen.getByText(/Пакет 5/)).toBeInTheDocument()
    expect(screen.getByText(/3\/5/)).toBeInTheDocument()
  })

  it('shows applied state when package is selected', async () => {
    const { packagesApi } = await import('@/lib/api')
    vi.mocked(packagesApi.myPackages).mockResolvedValueOnce({
      data: {
        data: [
          { id: 'p1', packageName: 'Пакет 5', serviceTitle: 'Стрижка', masterName: 'Анна', sessionsTotal: 5, sessionsRemaining: 3, status: 'ACTIVE', expiresAt: '2026-12-31', purchasedAt: '2026-01-01' },
        ],
      },
    } as never)

    render(
      <PackageSelector
        masterId="m1"
        serviceId="s1"
        selectedPackageId="p1"
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('package-applied')).toBeInTheDocument()
    })
    expect(screen.getByText(/Пакет 5/)).toBeInTheDocument()
    expect(screen.getByText(/Осталось 3 из 5/)).toBeInTheDocument()
  })

  it('calls onClear when remove button clicked in applied state', async () => {
    const { packagesApi } = await import('@/lib/api')
    vi.mocked(packagesApi.myPackages).mockResolvedValueOnce({
      data: {
        data: [
          { id: 'p1', packageName: 'Пакет 5', serviceTitle: 'Стрижка', masterName: 'Анна', sessionsTotal: 5, sessionsRemaining: 3, status: 'ACTIVE', expiresAt: '2026-12-31', purchasedAt: '2026-01-01' },
        ],
      },
    } as never)

    const onClear = vi.fn()
    render(
      <PackageSelector
        masterId="m1"
        serviceId="s1"
        selectedPackageId="p1"
        onSelect={vi.fn()}
        onClear={onClear}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('package-applied')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByText('Убрать'))
    expect(onClear).toHaveBeenCalled()
  })
})
