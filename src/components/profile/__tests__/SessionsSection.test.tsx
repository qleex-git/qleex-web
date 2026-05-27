import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/hooks/useSessions', () => ({
  useSessions: vi.fn(),
  useRevokeSession: vi.fn(),
  useRevokeOtherSessions: vi.fn(),
}))

import { SessionsSection } from '../SessionsSection'
import { useSessions, useRevokeSession, useRevokeOtherSessions } from '@/hooks/useSessions'

const mockUseSessions = vi.mocked(useSessions)
const mockUseRevokeSession = vi.mocked(useRevokeSession)
const mockUseRevokeOtherSessions = vi.mocked(useRevokeOtherSessions)

const sessions = [
  {
    id: 'sess-1',
    current: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    ipPrefix: '203.0.113.0/24',
    createdAt: '2026-05-27T10:00:00Z',
    lastUsedAt: '2026-05-27T11:00:00Z',
  },
  {
    id: 'sess-2',
    current: false,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0)',
    ipPrefix: '198.51.100.0/24',
    createdAt: '2026-05-26T10:00:00Z',
    lastUsedAt: '2026-05-26T11:00:00Z',
  },
]

const baseRevoke: { mutate: ReturnType<typeof vi.fn>; isPending: boolean; variables: unknown } = {
  mutate: vi.fn(),
  isPending: false,
  variables: undefined,
}

const baseRevokeOther: { mutate: ReturnType<typeof vi.fn>; isPending: boolean } = {
  mutate: vi.fn(),
  isPending: false,
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUseRevokeSession.mockReturnValue(baseRevoke as never)
  mockUseRevokeOtherSessions.mockReturnValue(baseRevokeOther as never)
})

describe('SessionsSection', () => {
  it('renders shimmer when sessions are loading', () => {
    mockUseSessions.mockReturnValue({ isLoading: true } as never)
    render(<SessionsSection />)
    expect(screen.getByTestId('security-sessions-section')).toBeInTheDocument()
  })

  it('renders nothing when the sessions list is empty (already-loaded path)', () => {
    mockUseSessions.mockReturnValue({ isLoading: false, data: [] } as never)
    const { container } = render(<SessionsSection />)
    // Component returns null on empty list — nothing rendered.
    expect(container.innerHTML).toBe('')
  })

  it('renders one row per session with masked device + IP', () => {
    mockUseSessions.mockReturnValue({ isLoading: false, data: sessions } as never)
    render(<SessionsSection />)

    expect(screen.getByTestId('session-row-sess-1')).toBeInTheDocument()
    expect(screen.getByTestId('session-row-sess-2')).toBeInTheDocument()
    // Device-label parser maps iPhone UA → "iPhone"; Windows UA → "Windows".
    expect(screen.getByText('iPhone')).toBeInTheDocument()
    expect(screen.getByText('Windows')).toBeInTheDocument()
  })

  it('shows "Текущая" chip on the current session and a revoke button on others', () => {
    mockUseSessions.mockReturnValue({ isLoading: false, data: sessions } as never)
    render(<SessionsSection />)

    // Current session gets the chip but NO revoke button.
    expect(screen.getByTestId('session-current-chip')).toBeInTheDocument()
    // Other session has the revoke button targeted by its session id.
    expect(screen.getByTestId('session-revoke-sess-2')).toBeInTheDocument()
    // Current session must NOT have a revoke button (would self-logout).
    expect(screen.queryByTestId('session-revoke-sess-1')).not.toBeInTheDocument()
  })

  it('clicking the per-row revoke button fires the mutation with the session id', async () => {
    mockUseSessions.mockReturnValue({ isLoading: false, data: sessions } as never)
    const revokeMutate = vi.fn()
    mockUseRevokeSession.mockReturnValue({ ...baseRevoke, mutate: revokeMutate } as never)

    const user = userEvent.setup({ delay: null })
    render(<SessionsSection />)

    await user.click(screen.getByTestId('session-revoke-sess-2'))
    expect(revokeMutate).toHaveBeenCalledWith('sess-2')
  })

  it('"Завершить все остальные" opens AlertDialog — confirm fires the mutation', async () => {
    mockUseSessions.mockReturnValue({ isLoading: false, data: sessions } as never)
    const revokeOtherMutate = vi.fn()
    mockUseRevokeOtherSessions.mockReturnValue(
      { ...baseRevokeOther, mutate: revokeOtherMutate } as never,
    )

    const user = userEvent.setup({ delay: null })
    render(<SessionsSection />)

    // First click — dialog opens, mutation NOT yet called.
    await user.click(screen.getByTestId('security-revoke-other'))
    expect(revokeOtherMutate).not.toHaveBeenCalled()

    // Confirm inside the AlertDialog.
    const confirmBtn = await screen.findByTestId('security-revoke-other-confirm-confirm')
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(revokeOtherMutate).toHaveBeenCalledTimes(1)
    })
  })

  it('"Завершить все остальные" is hidden when only the current session exists', () => {
    mockUseSessions.mockReturnValue({
      isLoading: false,
      data: [sessions[0]],
    } as never)
    render(<SessionsSection />)
    expect(screen.queryByTestId('security-revoke-other')).not.toBeInTheDocument()
  })
})
