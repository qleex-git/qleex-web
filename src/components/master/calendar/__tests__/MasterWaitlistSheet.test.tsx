import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MasterWaitlistSheet } from '../MasterWaitlistSheet'

vi.mock('@/hooks/useMasterWaitlist', () => ({
  useMasterWaitlist: vi.fn(),
}))

const offerMock = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api', () => ({ mastersApi: { offerWaitlistForDate: offerMock } }))

const toastFn = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastFn }))

const { useMasterWaitlist } = await import('@/hooks/useMasterWaitlist')
const mockHook = vi.mocked(useMasterWaitlist)

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  date: '2026-03-25',
  dateLabel: '25 марта',
}

describe('MasterWaitlistSheet', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists the queue with FIFO position, client name and waiting status', () => {
    mockHook.mockReturnValue({
      data: [
        {
          id: 'w1', position: 1, clientId: 'c1', clientName: 'Анна', serviceId: 's1', serviceName: 'Маникюр',
          desiredDate: '2026-03-25', desiredTimeFrom: '14:00:00', desiredTimeTo: '16:00:00',
          status: 'ACTIVE', createdAt: '2026-03-22T10:00:00Z',
        },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useMasterWaitlist>)

    render(<Wrapper><MasterWaitlistSheet {...baseProps} /></Wrapper>)

    expect(screen.getByTestId('master-waitlist-list')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText(/Маникюр/)).toBeInTheDocument()
    expect(screen.getByText(/14:00–16:00/)).toBeInTheDocument()
    expect(screen.getByText('ждёт')).toBeInTheDocument()
  })

  it('renders an empty state when nobody is waiting', () => {
    mockHook.mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useMasterWaitlist>)

    render(<Wrapper><MasterWaitlistSheet {...baseProps} /></Wrapper>)

    expect(screen.getByTestId('master-waitlist-empty')).toBeInTheDocument()
  })

  it('flags an OFFERED entry (auto-offer currently out)', () => {
    mockHook.mockReturnValue({
      data: [
        {
          id: 'w2', position: 1, clientId: 'c2', clientName: 'Борис', serviceId: 's1', serviceName: 'Стрижка',
          desiredDate: '2026-03-25', status: 'OFFERED', offerExpiresAt: '2026-03-25T12:00:00Z',
          createdAt: '2026-03-22T10:00:00Z',
        },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useMasterWaitlist>)

    render(<Wrapper><MasterWaitlistSheet {...baseProps} /></Wrapper>)

    expect(screen.getByTestId('master-waitlist-offered')).toBeInTheDocument()
    // An OFFERED-only queue has no ACTIVE waiter → the "offer a slot" CTA is hidden.
    expect(screen.queryByTestId('offer-waitlist-btn')).not.toBeInTheDocument()
  })

  it('offers an idle gap to the queue and toasts the outcome', async () => {
    offerMock.mockResolvedValue({ data: { data: { status: 'OFFERED', offeredClientName: 'Анна' } } })
    mockHook.mockReturnValue({
      data: [
        {
          id: 'w1', position: 1, clientId: 'c1', clientName: 'Анна', serviceId: 's1', serviceName: 'Маникюр',
          desiredDate: '2026-03-25', status: 'ACTIVE', createdAt: '2026-03-22T10:00:00Z',
        },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useMasterWaitlist>)

    render(<Wrapper><MasterWaitlistSheet {...baseProps} /></Wrapper>)
    fireEvent.click(screen.getByTestId('offer-waitlist-btn'))

    await waitFor(() => expect(offerMock).toHaveBeenCalledWith('2026-03-25'))
    await waitFor(() => expect(toastFn.success).toHaveBeenCalled())
  })
})
