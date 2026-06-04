import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/api', () => ({
  authApi: {
    staffLogin: vi.fn(),
    staffLoginVerify: vi.fn(),
    whoami: vi.fn(),
  },
}))
vi.mock('@/lib/auth-session', () => ({ createSession: vi.fn(() => Promise.resolve()) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setTokens: vi.fn(), setUser: vi.fn(), logout: vi.fn() }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/components/auth/TurnstileWidget', () => ({ TurnstileWidget: () => null }))

import { AdminAuthPage } from '../AdminAuthPage'
import { authApi } from '@/lib/api'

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
})
