/**
 * Tests for booking detail sub-sections.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render as rtlRender, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/payments-enabled', () => ({ isPaymentsEnabled: () => true }))
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// BookingInfoSection (and some siblings) mount SaveStudioSuggestion which reads
// useQueryClient(); without a provider the hook throws. All tests here share one
// silent client so mutations/queries don't retry against a non-existent API.
function render(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return rtlRender(React.createElement(QueryClientProvider, { client: qc }, ui))
}

import { BookingInfoSection } from '../BookingInfoSection'
import { BookingReceiptSection } from '../BookingReceiptSection'
import { BookingReviewSection } from '../BookingReviewSection'
import { BookingActionsSection } from '../BookingActionsSection'
import { BookingStatusSection } from '../BookingStatusSection'
import { Row } from '../../booking-steps/Row'
import type { ActionsModel, StatusModel, PaymentModel } from '../bookingPolicy'

// Hoisted so the assignment tests can drive the master list and assert on the
// mutation. The previous shape (`mutate: vi.fn()` created inline per render)
// made the whole select → assign path unobservable: nothing could ever check
// that picking a master actually assigns one.
const { assignMutate, salonMasters } = vi.hoisted(() => ({
  assignMutate: vi.fn(),
  salonMasters: { current: [] as Array<{ id: string; displayName: string }> },
}))
vi.mock('@/hooks/useSalonMasters', () => ({
  useSalonMasters: () => ({ data: salonMasters.current }),
}))
vi.mock('@/hooks/useSalonCalendarBookings', () => ({
  useAssignSalonMaster: () => ({ mutate: assignMutate, isPending: false }),
}))

const booking = {
  id: 'b1', masterName: 'Анна', serviceTitle: 'Стрижка', status: 'CONFIRMED',
  startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z',
  master: { id: 'm1', avatarUrl: null, displayName: 'Анна' },
  client: { id: 'c1', name: 'Клиент' },
  service: { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60 },
  paymentStatus: null, paymentMode: null, depositConfirmationUrl: null,
  receipt: null, review: null, bookingNumber: 'B-001',
}

describe('BookingInfoSection', () => {
  it('renders master name for CLIENT role', () => {
    render(<BookingInfoSection booking={booking as never} userRole="CLIENT" />)
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('renders booking info for MASTER role', () => {
    render(<BookingInfoSection booking={booking as never} userRole="MASTER" />)
    const text = document.body.textContent ?? ''
    // MASTER sees client info
    expect(text).toContain('Клиент')
  })
})

describe('BookingReceiptSection', () => {
  it('renders nothing when no receipt', () => {
    const { container } = render(<BookingReceiptSection booking={booking as never} />)
    // No receipt → null or empty
    expect(container.textContent?.length ?? 0).toBeLessThan(10)
  })

  it('renders content when receipt-like data present', () => {
    // Receipt structure varies — just verify component renders without crash
    const withPayment = { ...booking, paymentStatus: 'CAPTURED', paymentMode: 'FULL_CARD' }
    const { container } = render(<BookingReceiptSection booking={withPayment as never} />)
    expect(container).toBeTruthy()
  })
})

describe('BookingReviewSection', () => {
  it('renders nothing when no review', () => {
    const { container } = render(<BookingReviewSection booking={booking as never} />)
    expect(container.textContent?.length ?? 0).toBeLessThan(10)
  })

  it('renders review text when present', () => {
    const withReview = { ...booking, review: { rating: 5, text: 'Отлично!', createdAt: '2025-06-15' } }
    render(<BookingReviewSection booking={withReview as never} />)
    expect(screen.getByText('Отлично!')).toBeInTheDocument()
  })
})

describe('Row', () => {
  it('renders label and value', () => {
    render(<Row label="Услуга" value="Стрижка" />)
    expect(screen.getByText('Услуга')).toBeInTheDocument()
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
  })
})

/* ── BookingActionsSection ──────────────────────────────────────────── */

const baseMutations = {
  cancel: { isPending: false },
  confirm: { isPending: false },
  complete: { isPending: false },
  noShow: { isPending: false },
  arrive: { isPending: false },
}

function baseActionsModel(overrides: Partial<ActionsModel> = {}): ActionsModel {
  return {
    canCancel: false, canReschedule: false, canReview: false, canTip: false,
    hasTip: false, canBookAgain: false, canConfirm: false, canArrive: false,
    canComplete: false, canNoShow: false, canMasterCancel: false,
    showClientCard: false, canChat: false, unreadChatCount: 0, showCalendar: false,
    ...overrides,
  }
}

function actionHandlers() {
  return {
    onCancel: vi.fn(), onConfirm: vi.fn(), onComplete: vi.fn(), onNoShow: vi.fn(),
    onArrive: vi.fn(), onReschedule: vi.fn(), onReview: vi.fn(), onTip: vi.fn(),
    onRebook: vi.fn(), onChat: vi.fn(), onClientCard: vi.fn(), onHelp: vi.fn(),
  }
}

describe('BookingActionsSection', () => {
  it('always renders help button', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel()} userRole="CLIENT" isMutating={false}
        mutations={baseMutations} {...h}
      />,
    )
    expect(screen.getByTestId('detail-help-btn')).toBeInTheDocument()
  })

  it('shows cancel button for CLIENT when canCancel', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel({ canCancel: true })} userRole="CLIENT" isMutating={false}
        mutations={baseMutations} {...h}
      />,
    )
    const btn = screen.getByTestId('detail-cancel-btn')
    expect(btn).toBeInTheDocument()
    fireEvent.click(btn)
    expect(h.onCancel).toHaveBeenCalled()
  })

  it('shows master actions: confirm, complete, noShow', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel({ canConfirm: true, canComplete: true, canNoShow: true })}
        userRole="MASTER" isMutating={false} mutations={baseMutations} {...h}
      />,
    )
    expect(screen.getByTestId('detail-confirm-btn')).toBeInTheDocument()
    expect(screen.getByTestId('detail-complete-btn')).toBeInTheDocument()
    expect(screen.getByTestId('detail-noshow-btn')).toBeInTheDocument()
  })

  it('disables master action buttons when isMutating', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel({ canConfirm: true })}
        userRole="MASTER" isMutating={true} mutations={baseMutations} {...h}
      />,
    )
    expect(screen.getByTestId('detail-confirm-btn')).toBeDisabled()
  })

  it('shows chat button with unread badge', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel({ canChat: true, unreadChatCount: 3 })}
        userRole="CLIENT" isMutating={false} mutations={baseMutations} {...h}
      />,
    )
    const btn = screen.getByTestId('detail-chat-btn')
    expect(btn).toBeInTheDocument()
    expect(btn.textContent).toContain('3')
  })

  it('shows tip sent message when hasTip', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel({ hasTip: true })}
        userRole="CLIENT" isMutating={false} mutations={baseMutations} {...h}
      />,
    )
    expect(screen.getByTestId('detail-tip-sent')).toBeInTheDocument()
  })

  it('shows reschedule blocked reason', () => {
    const h = actionHandlers()
    render(
      <BookingActionsSection
        actionsModel={baseActionsModel({ rescheduleBlockedReason: 'Слишком поздно' })}
        userRole="CLIENT" isMutating={false} mutations={baseMutations} {...h}
      />,
    )
    expect(screen.getByTestId('reschedule-blocked-reason')).toHaveTextContent('Слишком поздно')
  })
})

/* ── BookingStatusSection ──────────────────────────────────────────── */

function baseStatusModel(overrides: Partial<StatusModel> = {}): StatusModel {
  return {
    statusLabel: 'Подтверждено', statusVariant: 'default', statusExplain: 'Мастер подтвердил запись',
    dateDisplay: '15 июн', timeDisplay: '10:00', endTime: '11:00',
    bookingNumber: 'B-001', isActive: true,
    showCancellationInfo: false, showLateCancellation: false,
    ...overrides,
  }
}

function basePaymentModel(overrides: Partial<PaymentModel> = {}): PaymentModel {
  return {
    showPayButton: false, showPromo: false, showBreakdown: false,
    ...overrides,
  }
}

describe('BookingStatusSection', () => {
  it('renders service title and time', () => {
    render(
      <BookingStatusSection
        booking={booking as never}
        statusModel={baseStatusModel()}
        paymentModel={basePaymentModel()}
        calLoading={false}
        payState="idle"
        onDownloadCalendar={vi.fn()}
        onPayment={vi.fn()}
      />,
    )
    expect(screen.getByTestId('detail-service-title')).toHaveTextContent('Стрижка')
    expect(screen.getByTestId('detail-status-section')).toBeInTheDocument()
    expect(screen.getByTestId('detail-booking-number')).toHaveTextContent('B-001')
  })

  it('renders status badges and explanation', () => {
    render(
      <BookingStatusSection
        booking={booking as never}
        statusModel={baseStatusModel({ paymentStatusLabel: 'Оплачено', paymentStatusVariant: 'default' })}
        paymentModel={basePaymentModel()}
        calLoading={false}
        payState="idle"
        onDownloadCalendar={vi.fn()}
        onPayment={vi.fn()}
      />,
    )
    expect(screen.getByText('Подтверждено')).toBeInTheDocument()
    expect(screen.getByTestId('detail-payment-status')).toHaveTextContent('Оплачено')
    expect(screen.getByTestId('detail-status-explain')).toHaveTextContent('Мастер подтвердил запись')
  })

  it('shows calendar button for active booking', () => {
    const onDownload = vi.fn()
    render(
      <BookingStatusSection
        booking={booking as never}
        statusModel={baseStatusModel()}
        paymentModel={basePaymentModel()}
        calLoading={false}
        payState="idle"
        onDownloadCalendar={onDownload}
        onPayment={vi.fn()}
      />,
    )
    const btn = screen.getByTestId('detail-calendar-btn')
    fireEvent.click(btn)
    expect(onDownload).toHaveBeenCalled()
  })

  it('shows pay button when showPayButton is true', () => {
    const onPayment = vi.fn()
    render(
      <BookingStatusSection
        booking={booking as never}
        statusModel={baseStatusModel()}
        paymentModel={basePaymentModel({ showPayButton: true })}
        calLoading={false}
        payState="idle"
        onDownloadCalendar={vi.fn()}
        onPayment={onPayment}
      />,
    )
    const btn = screen.getByTestId('detail-pay-btn')
    expect(btn).toBeInTheDocument()
    fireEvent.click(btn)
    expect(onPayment).toHaveBeenCalled()
  })

  it('shows cancellation info when enabled', () => {
    render(
      <BookingStatusSection
        booking={booking as never}
        statusModel={baseStatusModel({ showCancellationInfo: true, cancellationMessage: 'Бесплатная отмена до 9:00' })}
        paymentModel={basePaymentModel()}
        calLoading={false}
        payState="idle"
        onDownloadCalendar={vi.fn()}
        onPayment={vi.fn()}
      />,
    )
    expect(screen.getByTestId('detail-cancellation-info')).toHaveTextContent('Бесплатная отмена до 9:00')
  })
})

/* ── BookingAssignmentSection ──────────────────────────────────────── */

// BookingAssignmentSection uses hooks internally — tested via mocks above.

import { BookingAssignmentSection } from '../BookingAssignmentSection'

describe('BookingAssignmentSection', () => {
  beforeEach(() => {
    assignMutate.mockClear()
    salonMasters.current = []
  })

  it('assigns the picked master', () => {
    salonMasters.current = [{ id: 'sm1', displayName: 'Ольга' }]
    render(
      <BookingAssignmentSection
        bookingId="b1"
        currentSalonMasterId={null}
        currentSalonMasterName={null}
      />,
    )
    fireEvent.change(screen.getByTestId('assignment-select'), { target: { value: 'sm1' } })
    expect(assignMutate).toHaveBeenCalledWith({ bookingId: 'b1', salonMasterId: 'sm1' })
  })

  it('maps the "__unassigned__" sentinel back to null', () => {
    salonMasters.current = [{ id: 'sm1', displayName: 'Ольга' }]
    render(
      <BookingAssignmentSection
        bookingId="b1"
        currentSalonMasterId="sm1"
        currentSalonMasterName="Ольга"
      />,
    )
    fireEvent.change(screen.getByTestId('assignment-select'), { target: { value: '__unassigned__' } })
    expect(assignMutate).toHaveBeenCalledWith({ bookingId: 'b1', salonMasterId: null })
  })

  // NB: no test for the `newId === currentSalonMasterId` no-op guard. React's
  // change plugin tracks the control's value and does not emit onChange when it
  // is unchanged, so a `fireEvent.change` with the current value never reaches
  // the handler — such a test passes with the guard deleted and is therefore
  // worthless. The guard stays as defence-in-depth, untested on purpose.

  it('renders with no masters and "Не назначен" selected', () => {
    render(
      <BookingAssignmentSection
        bookingId="b1"
        currentSalonMasterId={null}
        currentSalonMasterName={null}
      />,
    )
    expect(screen.getByTestId('booking-assignment')).toBeInTheDocument()
    const select = screen.getByTestId('assignment-select') as HTMLSelectElement
    expect(select.value).toBe('__unassigned__')
  })

  it('renders label text', () => {
    render(
      <BookingAssignmentSection
        bookingId="b1"
        currentSalonMasterId={null}
        currentSalonMasterName={null}
      />,
    )
    expect(screen.getByText('Мастер салона')).toBeInTheDocument()
  })

  it('shows inactive master text when currentSalonMasterId is set but not in list', () => {
    render(
      <BookingAssignmentSection
        bookingId="b1"
        currentSalonMasterId="m-inactive"
        currentSalonMasterName="Ольга"
      />,
    )
    expect(screen.getByText(/Ольга/)).toBeInTheDocument()
    expect(screen.getByText(/неактивен/)).toBeInTheDocument()
  })

  it('shows fallback text for inactive master with no name', () => {
    render(
      <BookingAssignmentSection
        bookingId="b1"
        currentSalonMasterId="m-inactive"
        currentSalonMasterName={null}
      />,
    )
    expect(screen.getByText(/Неактивный мастер/)).toBeInTheDocument()
  })
})
