import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import EmailRevertPage from '../page'

const mocks = vi.hoisted(() => ({
  executeRevert: vi.fn(),
  searchParamsGet: vi.fn(),
}))

vi.mock('@/lib/api/email', () => ({
  emailApi: { executeRevert: mocks.executeRevert },
}))

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({ get: mocks.searchParamsGet }),
}))

describe('EmailRevertPage', () => {
  beforeEach(() => {
    mocks.executeRevert.mockReset()
    mocks.searchParamsGet.mockReset()
  })

  it('without token — renders "ссылка некорректна"', () => {
    mocks.searchParamsGet.mockReturnValue(null)
    render(<EmailRevertPage />)
    expect(screen.getByText('Ссылка некорректна')).toBeInTheDocument()
    expect(screen.queryByTestId('email-revert-confirm')).toBeNull()
  })

  it('with token — renders confirm button (does NOT call backend on render)', () => {
    mocks.searchParamsGet.mockReturnValue('signed-token')
    render(<EmailRevertPage />)
    expect(screen.getByTestId('email-revert-confirm')).toBeInTheDocument()
    // Critical anti-scanner property: GET-render must not consume the token.
    expect(mocks.executeRevert).not.toHaveBeenCalled()
  })

  it('confirm click — calls executeRevert and renders success', async () => {
    mocks.searchParamsGet.mockReturnValue('signed-token')
    mocks.executeRevert.mockResolvedValueOnce({ data: { success: true } })
    const user = userEvent.setup()
    render(<EmailRevertPage />)
    await user.click(screen.getByTestId('email-revert-confirm'))
    await waitFor(() => expect(screen.getByText('Email возвращён')).toBeInTheDocument())
    expect(mocks.executeRevert).toHaveBeenCalledWith('signed-token')
  })

  it('expired window — renders dedicated message', async () => {
    mocks.searchParamsGet.mockReturnValue('signed-token')
    const error = new axios.AxiosError('Expired', undefined, undefined, undefined, {
      status: 410,
      data: { success: false, errorCode: 'EMAIL_REVERT_EXPIRED' },
    } as unknown as never)
    mocks.executeRevert.mockRejectedValueOnce(error)
    const user = userEvent.setup()
    render(<EmailRevertPage />)
    await user.click(screen.getByTestId('email-revert-confirm'))
    await waitFor(() => expect(screen.getByText('Окно отмены закрыто')).toBeInTheDocument())
  })

  it('invalid token — renders dedicated message', async () => {
    mocks.searchParamsGet.mockReturnValue('signed-token')
    const error = new axios.AxiosError('Bad token', undefined, undefined, undefined, {
      status: 400,
      data: { success: false, errorCode: 'EMAIL_REVERT_INVALID_TOKEN' },
    } as unknown as never)
    mocks.executeRevert.mockRejectedValueOnce(error)
    const user = userEvent.setup()
    render(<EmailRevertPage />)
    await user.click(screen.getByTestId('email-revert-confirm'))
    await waitFor(() => expect(screen.getByText('Ссылка недействительна')).toBeInTheDocument())
  })
})
