import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from 'sonner'
import { DeleteAccountDialog } from '../DeleteAccountDialog'

const mocks = vi.hoisted(() => ({
  deleteAccount: vi.fn(),
  setUser: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  authApi: {
    deleteAccount: mocks.deleteAccount,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setUser: mocks.setUser }),
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

function renderDialog() {
  render(
    <DeleteAccountDialog trigger={<button data-testid="open-btn">Удалить аккаунт</button>} />,
    { wrapper },
  )
}

describe('DeleteAccountDialog', () => {
  beforeEach(() => {
    mocks.deleteAccount.mockReset()
    mocks.setUser.mockReset()
  })

  it('opens dialog on trigger click', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId('open-btn'))
    expect(screen.getByTestId('delete-confirm-input')).toBeInTheDocument()
  })

  it('confirm button is disabled when input is empty', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId('open-btn'))
    expect(screen.getByTestId('delete-confirm-button')).toBeDisabled()
  })

  it('confirm button is disabled when input is wrong', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId('open-btn'))
    await user.type(screen.getByTestId('delete-confirm-input'), 'delete')
    expect(screen.getByTestId('delete-confirm-button')).toBeDisabled()
  })

  it('confirm button is enabled when input is DELETE', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId('open-btn'))
    await user.type(screen.getByTestId('delete-confirm-input'), 'DELETE')
    expect(screen.getByTestId('delete-confirm-button')).not.toBeDisabled()
  })

  it('calls deleteAccount and updates user in store on success', async () => {
    const updatedUser = { id: '1', status: 'PENDING_DELETION', deletionScheduledAt: '2026-04-04T03:00:00Z' }
    mocks.deleteAccount.mockResolvedValue({ data: { success: true, data: updatedUser } })

    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId('open-btn'))
    await user.type(screen.getByTestId('delete-confirm-input'), 'DELETE')
    await user.click(screen.getByTestId('delete-confirm-button'))

    await waitFor(() => expect(mocks.deleteAccount).toHaveBeenCalledOnce())
    await waitFor(() => expect(mocks.setUser).toHaveBeenCalledWith(updatedUser))
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
  })

  it('shows error toast on API error', async () => {
    mocks.deleteAccount.mockRejectedValue({ response: { data: { error: 'Есть активные записи' } } })

    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId('open-btn'))
    await user.type(screen.getByTestId('delete-confirm-input'), 'DELETE')
    await user.click(screen.getByTestId('delete-confirm-button'))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Есть активные записи'))
  })
})
