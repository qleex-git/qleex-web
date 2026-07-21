import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/api', () => ({
  authApi: {
    staffLogin: vi.fn(),
    staffLoginVerify: vi.fn(),
    staffLoginWebauthnOptions: vi.fn(),
    staffLoginWebauthnVerify: vi.fn(),
    staffLoginRecovery: vi.fn(),
    whoami: vi.fn(),
  },
}))
vi.mock('@/lib/auth-session', () => ({ createSession: vi.fn(() => Promise.resolve()) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setTokens: vi.fn(), setUser: vi.fn(), logout: vi.fn() }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/components/auth/CaptchaWidget', () => ({ CaptchaWidget: () => null }))
vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(() => Promise.resolve({ id: 'cred', response: {} })),
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { AdminAuthPage } from '../AdminAuthPage'
import { authApi } from '@/lib/api'
import { startAuthentication } from '@simplewebauthn/browser'
import { toast } from 'sonner'

const mockStaffLogin = vi.mocked(authApi.staffLogin)

beforeEach(() => vi.clearAllMocks())

describe('AdminAuthPage — 2-step staff login', () => {
  it('renders email + password credentials step (no phone tab)', () => {
    render(<AdminAuthPage returnTo="/admin" />)
    expect(screen.getByTestId('admin-email-input')).toBeInTheDocument()
    expect(screen.getByTestId('admin-password-input')).toBeInTheDocument()
    expect(screen.queryByTestId('admin-mode-phone')).not.toBeInTheDocument()
  })

  it('submitting credentials calls staffLogin and advances to the OTP step', async () => {
    mockStaffLogin.mockResolvedValue({
      data: { data: { otpRequired: true, preAuthToken: 'pat-123' } },
    } as never)

    render(<AdminAuthPage returnTo="/admin" />)
    fireEvent.change(screen.getByTestId('admin-email-input'), { target: { value: 'admin@qleex.com' } })
    fireEvent.change(screen.getByTestId('admin-password-input'), { target: { value: 'Secret123!xx' } })
    fireEvent.click(screen.getByText('Войти'))

    await waitFor(() =>
      expect(mockStaffLogin).toHaveBeenCalledWith('admin@qleex.com', 'Secret123!xx', null),
    )
    await waitFor(() => expect(screen.getByText('Код подтверждения')).toBeInTheDocument())
  })

  it('hints SMS/email code autofill on every OTP digit box', async () => {
    mockStaffLogin.mockResolvedValue({
      data: { data: { otpRequired: true, preAuthToken: 'pat-123' } },
    } as never)

    render(<AdminAuthPage returnTo="/admin" />)
    fireEvent.change(screen.getByTestId('admin-email-input'), { target: { value: 'admin@qleex.com' } })
    fireEvent.change(screen.getByTestId('admin-password-input'), { target: { value: 'Secret123!xx' } })
    fireEvent.click(screen.getByText('Войти'))
    await waitFor(() => expect(screen.getByText('Код подтверждения')).toBeInTheDocument())

    const digits = screen.getAllByLabelText(/^Цифра \d кода подтверждения$/)
    expect(digits).toHaveLength(6)
    for (const input of digits) {
      expect(input).toHaveAttribute('autocomplete', 'one-time-code')
      expect(input).toHaveAttribute('inputmode', 'numeric')
    }
  })

  it('routes an enrolled (WEBAUTHN) user to the passkey step, then verifies the assertion', async () => {
    mockStaffLogin.mockResolvedValue({
      data: { data: { otpRequired: true, preAuthToken: 'pat-wa', mfaMethod: 'WEBAUTHN' } },
    } as never)
    vi.mocked(authApi.staffLoginWebauthnOptions).mockResolvedValue({
      data: { data: JSON.stringify({ publicKey: { challenge: 'x' } }) },
    } as never)
    vi.mocked(authApi.staffLoginWebauthnVerify).mockResolvedValue({
      data: { data: { accessToken: 'at', refreshToken: 'rt', tokenType: 'Bearer', mustChangePassword: false } },
    } as never)
    vi.mocked(authApi.whoami).mockResolvedValue({ data: { data: { role: 'ADMIN' } } } as never)

    render(<AdminAuthPage returnTo="/admin" />)
    fireEvent.change(screen.getByTestId('admin-email-input'), { target: { value: 'admin@qleex.com' } })
    fireEvent.change(screen.getByTestId('admin-password-input'), { target: { value: 'Secret123!xx' } })
    fireEvent.click(screen.getByText('Войти'))

    // Passkey step (NOT the OTP step).
    const passkeyBtn = await screen.findByText('Подтвердить passkey')
    expect(screen.queryByText('Код подтверждения')).not.toBeInTheDocument()
    fireEvent.click(passkeyBtn)

    await waitFor(() => expect(authApi.staffLoginWebauthnOptions).toHaveBeenCalledWith('pat-wa'))
    await waitFor(() => expect(authApi.staffLoginWebauthnVerify).toHaveBeenCalled())
  })

  it('a cancelled passkey prompt shows no error toast and keeps the user on the step', async () => {
    mockStaffLogin.mockResolvedValue({
      data: { data: { otpRequired: true, preAuthToken: 'pat-wa', mfaMethod: 'WEBAUTHN' } },
    } as never)
    vi.mocked(authApi.staffLoginWebauthnOptions).mockResolvedValue({
      data: { data: JSON.stringify({ publicKey: { challenge: 'x' } }) },
    } as never)
    // OS prompt dismissed → @simplewebauthn rejects with a NotAllowedError.
    vi.mocked(startAuthentication).mockRejectedValueOnce(
      Object.assign(new Error('cancelled'), { name: 'NotAllowedError' }),
    )

    render(<AdminAuthPage returnTo="/admin" />)
    fireEvent.change(screen.getByTestId('admin-email-input'), { target: { value: 'admin@qleex.com' } })
    fireEvent.change(screen.getByTestId('admin-password-input'), { target: { value: 'Secret123!xx' } })
    fireEvent.click(screen.getByText('Войти'))

    const passkeyBtn = await screen.findByText('Подтвердить passkey')
    fireEvent.click(passkeyBtn)

    await waitFor(() => expect(startAuthentication).toHaveBeenCalled())
    expect(toast.error).not.toHaveBeenCalled()
    // Still on the passkey step — the button is re-enabled for a retry.
    expect(screen.getByText('Подтвердить passkey')).toBeInTheDocument()
    expect(authApi.staffLoginWebauthnVerify).not.toHaveBeenCalled()
  })
})
