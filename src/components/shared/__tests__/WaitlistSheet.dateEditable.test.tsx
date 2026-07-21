import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const addMock = vi.hoisted(() => vi.fn())

vi.mock('@/hooks/useWaitlist', () => ({
  useWaitlist: () => ({ data: [] }),
  useAddToWaitlist: () => ({ mutate: addMock, isPending: false }),
  useRemoveFromWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
  useClaimWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { isAuthenticated: boolean }) => boolean) => sel({ isAuthenticated: true }),
}))

import { WaitlistSheet } from '../WaitlistSheet'

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

const sheetProps = {
  open: true,
  onOpenChange: vi.fn(),
  masterId: 'm1',
  masterDisplayName: 'Мастер Анна',
  serviceId: 's1',
  serviceName: 'Маникюр',
  desiredDate: '2026-03-25',
}

describe('WaitlistSheet — dateEditable', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps the date read-only by default (BookingSheet contract unchanged)', () => {
    render(<Wrapper><WaitlistSheet {...sheetProps} /></Wrapper>)

    expect(screen.queryByTestId('waitlist-date')).not.toBeInTheDocument()
    expect(screen.getByText('2026-03-25')).toBeInTheDocument()
  })

  it('renders a date field when dateEditable is set, seeded from desiredDate', () => {
    render(<Wrapper><WaitlistSheet {...sheetProps} dateEditable /></Wrapper>)

    const input = screen.getByTestId('waitlist-date') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input.value).toBe('2026-03-25')
  })

  it('submits the edited date, not the seeded one', () => {
    render(<Wrapper><WaitlistSheet {...sheetProps} dateEditable /></Wrapper>)

    fireEvent.change(screen.getByTestId('waitlist-date'), { target: { value: '2026-04-02' } })
    fireEvent.click(screen.getByText('Встать в очередь'))

    expect(addMock).toHaveBeenCalledWith(
      expect.objectContaining({ masterId: 'm1', serviceId: 's1', desiredDate: '2026-04-02' }),
      expect.anything(),
    )
  })

  it('never submits an empty date', () => {
    render(<Wrapper><WaitlistSheet {...sheetProps} dateEditable /></Wrapper>)

    fireEvent.change(screen.getByTestId('waitlist-date'), { target: { value: '' } })
    fireEvent.click(screen.getByText('Встать в очередь'))

    expect(addMock).not.toHaveBeenCalled()
  })
})
