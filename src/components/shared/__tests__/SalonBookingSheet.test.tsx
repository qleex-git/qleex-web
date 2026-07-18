import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SalonBookingSheet } from '../SalonBookingSheet'
import { useSalonAnySlots, useSalonServiceMasters } from '@/hooks/useSalonBooking'

const mockCatalog = [
  { id: 's1', key: 'k1', name: 'Стрижка', durationMinutes: 60, minPriceKopecks: 200000, maxPriceKopecks: 300000, masterCount: 2 },
  { id: 's2', key: 'k2', name: 'Маникюр', durationMinutes: 90, minPriceKopecks: 150000, maxPriceKopecks: 150000, masterCount: 1 },
]

const mockSlot = {
  salonMasterId: 'sm1', salonMasterName: 'Анна',
  startsAt: '2026-08-01T10:00:00Z', priceKopecks: 200000, durationMinutes: 60,
}
// Computed with the same locale/options the component uses → timezone-independent.
const slotLabel = new Date(mockSlot.startsAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

const h = vi.hoisted(() => ({
  mutate: vi.fn(),
  openAuth: vi.fn(),
  authed: { value: false },
  authSheetOpen: { value: false },
}))

vi.mock('@/hooks/useSalonBooking', () => ({
  useSalonCatalog: vi.fn(() => ({ data: mockCatalog })),
  useSalonServiceMasters: vi.fn(() => ({ data: [] })),
  useSalonAnySlots: vi.fn(() => ({ data: [], isLoading: false })),
}))

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>
  return {
    ...actual,
    useMutation: vi.fn(() => ({ mutate: h.mutate, isPending: false })),
    useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { isAuthenticated: boolean }) => unknown) => sel({ isAuthenticated: h.authed.value }),
}))
vi.mock('@/stores/auth-sheet', () => ({
  useAuthSheetStore: (sel: (s: { open: boolean; openAuth: typeof h.openAuth }) => unknown) =>
    sel({ open: h.authSheetOpen.value, openAuth: h.openAuth }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

// The salon date step reuses the master month-calendar (BookingStepDate), which
// pulls in useQuery-backed availability hooks needing a QueryClientProvider.
// These tests exercise the slot / confirm / auth flow, not the calendar — stub it.
vi.mock('@/components/shared/booking-steps', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, BookingStepDate: () => null }
})

vi.mock('../ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? <div data-testid="sheet"><h2>{title}</h2>{children}</div> : null,
}))

describe('SalonBookingSheet', () => {
  const baseProps = {
    open: true,
    onOpenChange: vi.fn(),
    salonId: 'salon-1',
    salonName: 'Салон Красоты',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    h.authed.value = false
    h.authSheetOpen.value = false
    vi.mocked(useSalonAnySlots).mockReturnValue({ data: [], isLoading: false } as never)
    vi.mocked(useSalonServiceMasters).mockReturnValue({ data: [] } as never)
  })

  it('does not render when closed', () => {
    render(<SalonBookingSheet {...baseProps} open={false} />)
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('shows service step title', () => {
    render(<SalonBookingSheet {...baseProps} />)
    expect(screen.getByText('Выберите услугу')).toBeDefined()
  })

  it('renders service catalog', () => {
    render(<SalonBookingSheet {...baseProps} />)
    expect(screen.getByText('Стрижка')).toBeDefined()
    expect(screen.getByText('Маникюр')).toBeDefined()
  })

  it('advances to master step on service click', async () => {
    const user = userEvent.setup()
    render(<SalonBookingSheet {...baseProps} />)
    await user.click(screen.getByText('Стрижка'))
    expect(screen.getByText('Выберите мастера')).toBeDefined()
  })

  it('starts at master step when initialServiceId provided', () => {
    render(<SalonBookingSheet {...baseProps} initialServiceId="s1" />)
    expect(screen.getByText('Выберите мастера')).toBeDefined()
  })

  it('preselects a specific master handed in via initialMasterId', async () => {
    const offering = { salonMasterId: 'sm1', salonMasterName: 'Анна', serviceId: 's1', priceKopecks: 200000, durationMinutes: 60, onVacation: false }
    vi.mocked(useSalonServiceMasters).mockReturnValue({ data: [offering] } as never)
    render(<SalonBookingSheet {...baseProps} initialServiceId="s1" initialMasterId="sm1" />)
    // The one-shot preselect skips the master step and lands on the time step.
    expect(await screen.findByTestId('step-time')).toBeInTheDocument()
    expect(screen.queryByText('Выберите мастера')).not.toBeInTheDocument()
  })

  it('does NOT auto-preselect an on-vacation master (stays on the master step)', async () => {
    const offering = { salonMasterId: 'sm1', salonMasterName: 'Анна', serviceId: 's1', priceKopecks: 200000, durationMinutes: 60, onVacation: true }
    vi.mocked(useSalonServiceMasters).mockReturnValue({ data: [offering] } as never)
    render(<SalonBookingSheet {...baseProps} initialServiceId="s1" initialMasterId="sm1" />)
    // An on-vacation master must not be force-selected — the master step stays so the
    // visitor sees «Отпуск» and can choose someone else, matching the manual list gate.
    expect(await screen.findByText('Выберите мастера')).toBeInTheDocument()
    expect(screen.queryByTestId('step-time')).not.toBeInTheDocument()
  })

  // ── audit #6 — salon booking parity: late-auth gate at the commit point ──
  async function goToConfirm(user: ReturnType<typeof userEvent.setup>) {
    vi.mocked(useSalonAnySlots).mockReturnValue({ data: [mockSlot], isLoading: false } as never)
    render(<SalonBookingSheet {...baseProps} initialServiceId="s1" />)
    await user.click(screen.getByText('Любой мастер')) // master → time
    await user.click(screen.getByText(slotLabel))       // pick slot → confirm
    expect(screen.getByText('Подтверждение')).toBeDefined()
  }

  it('shows the 152-ФЗ transfer notice on the confirm step', async () => {
    const user = userEvent.setup()
    await goToConfirm(user)
    expect(screen.getByTestId('salon-transfer-notice')).toBeInTheDocument()
  })

  it('anonymous commit opens the auth sheet instead of booking directly (C1 parity)', async () => {
    const user = userEvent.setup()
    h.authed.value = false
    await goToConfirm(user)
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))
    expect(h.openAuth).toHaveBeenCalledTimes(1)
    expect(h.mutate).not.toHaveBeenCalled() // selection preserved; no dead-end 401
  })

  it('resumes the booking after login via onComplete', async () => {
    const user = userEvent.setup()
    h.authed.value = false
    await goToConfirm(user)
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))
    // Simulate a successful login: the auth sheet fires the onComplete it was handed.
    const onComplete = h.openAuth.mock.calls[0]?.[0]?.onComplete as (() => void) | undefined
    expect(onComplete).toBeTypeOf('function')
    onComplete?.()
    expect(h.mutate).toHaveBeenCalledTimes(1)
  })

  it('a dismissed auth attempt cannot resurrect the booking (generation guard)', async () => {
    const user = userEvent.setup()
    h.authed.value = false
    h.authSheetOpen.value = false
    vi.mocked(useSalonAnySlots).mockReturnValue({ data: [mockSlot], isLoading: false } as never)
    const { rerender } = render(<SalonBookingSheet {...baseProps} initialServiceId="s1" />)
    await user.click(screen.getByText('Любой мастер'))
    await user.click(screen.getByText(slotLabel))
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))
    const onComplete = h.openAuth.mock.calls[0]?.[0]?.onComplete as (() => void) | undefined

    // Auth sheet opens on top of us (guard active)…
    h.authSheetOpen.value = true
    rerender(<SalonBookingSheet {...baseProps} initialServiceId="s1" />)
    // …then the visitor dismisses it (the cancel effect bumps the generation).
    h.authSheetOpen.value = false
    rerender(<SalonBookingSheet {...baseProps} initialServiceId="s1" />)

    // The abandoned request resolves LATE and fires its now-stale onComplete:
    onComplete?.()
    expect(h.mutate).not.toHaveBeenCalled()
  })

  it('authenticated commit books directly without the auth sheet', async () => {
    const user = userEvent.setup()
    h.authed.value = true
    await goToConfirm(user)
    await user.click(screen.getByRole('button', { name: 'Подтвердить запись' }))
    expect(h.mutate).toHaveBeenCalledTimes(1)
    expect(h.openAuth).not.toHaveBeenCalled()
  })
})
