import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WaitlistSheet } from '../WaitlistSheet'

const claimMock = vi.hoisted(() => vi.fn())

vi.mock('@/hooks/useWaitlist', () => ({
  useWaitlist: vi.fn(),
  useAddToWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveFromWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
  useClaimWaitlist: () => ({ mutate: claimMock, isPending: false }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { isAuthenticated: boolean }) => boolean) => sel({ isAuthenticated: true }),
}))

const { useWaitlist } = await import('@/hooks/useWaitlist')
const mockUseWaitlist = vi.mocked(useWaitlist)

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

describe('WaitlistSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders queued state when already joined', () => {
    mockUseWaitlist.mockReturnValue({
      data: [
        {
          id: 'w1',
          masterId: 'm1',
          masterDisplayName: 'Мастер Анна',
          serviceId: 's1',
          serviceName: 'Маникюр',
          desiredDate: '2026-03-25',
          status: 'ACTIVE',
          createdAt: '2026-03-22T10:00:00Z',
        },
      ],
    } as unknown as ReturnType<typeof useWaitlist>)

    render(
      <Wrapper>
        <WaitlistSheet {...sheetProps} />
      </Wrapper>,
    )

    expect(screen.getByText('Вы в очереди')).toBeInTheDocument()
    expect(screen.getByText('Покинуть очередь')).toBeInTheDocument()
  })

  it('renders join state when not in queue', () => {
    mockUseWaitlist.mockReturnValue({
      data: [],
    } as unknown as ReturnType<typeof useWaitlist>)

    render(
      <Wrapper>
        <WaitlistSheet {...sheetProps} />
      </Wrapper>,
    )

    expect(screen.getByText('Встать в очередь')).toBeInTheDocument()
  })

  it('shows a claim button on an OFFERED slot and claims it on tap', () => {
    mockUseWaitlist.mockReturnValue({
      data: [
        {
          id: 'w1',
          masterId: 'm1',
          masterDisplayName: 'Мастер Анна',
          serviceId: 's1',
          serviceName: 'Маникюр',
          desiredDate: '2026-03-25',
          status: 'OFFERED',
          offerExpiresAt: '2026-03-25T12:00:00Z',
          createdAt: '2026-03-22T10:00:00Z',
        },
      ],
    } as unknown as ReturnType<typeof useWaitlist>)

    render(
      <Wrapper>
        <WaitlistSheet {...sheetProps} />
      </Wrapper>,
    )

    const btn = screen.getByTestId('waitlist-claim')
    expect(btn).toBeInTheDocument()
    fireEvent.click(btn)
    expect(claimMock).toHaveBeenCalledWith('w1', expect.anything())
  })
})
