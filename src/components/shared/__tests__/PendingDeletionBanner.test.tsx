import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PendingDeletionBanner } from '../PendingDeletionBanner'
import type { User } from '@/types/api'

const mocks = vi.hoisted(() => ({
  restoreAccount: vi.fn(),
  setUser: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  authApi: {
    restoreAccount: mocks.restoreAccount,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setUser: mocks.setUser }),
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const activeUser: User = {
  id: '00000000-0000-0000-0000-000000000001',
  name: 'Test User',
  role: 'CLIENT',
  status: 'ACTIVE',
  createdAt: '2025-01-01T00:00:00Z',
  accountContext: 'CLIENT',
  gender: 'NOT_SPECIFIED',
  uiState: {},
}

const pendingUser: User = {
  ...activeUser,
  status: 'PENDING_DELETION',
  deletionScheduledAt: '2026-04-04T03:00:00Z',
}

describe('PendingDeletionBanner', () => {
  beforeEach(() => {
    mocks.restoreAccount.mockReset()
    mocks.setUser.mockReset()
  })

  it('renders nothing for ACTIVE user', () => {
    const { container } = render(<PendingDeletionBanner user={activeUser} />, { wrapper })
    expect(container.innerHTML).toBe('')
  })

  it('shows banner with date for PENDING_DELETION user', () => {
    render(<PendingDeletionBanner user={pendingUser} />, { wrapper })
    expect(screen.getByTestId('pending-deletion-banner')).toBeInTheDocument()
    expect(screen.getByText(/04\.04\.2026/)).toBeInTheDocument()
  })

  it('calls restoreAccount and updates user in store on restore', async () => {
    const restoredUser: User = { ...activeUser, status: 'ACTIVE' }
    mocks.restoreAccount.mockResolvedValue({ data: { success: true, data: restoredUser } })

    const user = userEvent.setup()
    render(<PendingDeletionBanner user={pendingUser} />, { wrapper })
    await user.click(screen.getByTestId('restore-account-button'))

    await waitFor(() => expect(mocks.restoreAccount).toHaveBeenCalledOnce())
    await waitFor(() => expect(mocks.setUser).toHaveBeenCalledWith(restoredUser))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Аккаунт восстановлен'))
  })

  it('shows error toast on restore failure', async () => {
    mocks.restoreAccount.mockRejectedValue(new Error('server error'))

    const user = userEvent.setup()
    render(<PendingDeletionBanner user={pendingUser} />, { wrapper })
    await user.click(screen.getByTestId('restore-account-button'))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Не удалось восстановить аккаунт'))
  })
})
