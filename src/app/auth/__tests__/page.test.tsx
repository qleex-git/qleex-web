import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/auth',
  useSearchParams: () => new URLSearchParams('from=/masters'),
}))

vi.mock('@/lib/api', () => ({
  authApi: {
    requestPhoneOtp: vi.fn(),
    verifyPhoneOtp: vi.fn(),
    requestEmailOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
    telegramIntent: vi.fn(),
    telegramVerify: vi.fn(),
    whoami: vi.fn(),
    updateMe: vi.fn(),
  },
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

import AuthPage from '../page'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const mockRequestPhoneOtp = vi.mocked(authApi.requestPhoneOtp)
const mockVerifyPhoneOtp = vi.mocked(authApi.verifyPhoneOtp)
const mockRequestEmailOtp = vi.mocked(authApi.requestEmailOtp)
const mockVerifyEmailOtp = vi.mocked(authApi.verifyEmailOtp)
const mockTelegramIntent = vi.mocked(authApi.telegramIntent)
const mockTelegramVerify = vi.mocked(authApi.telegramVerify)
const mockWhoami = vi.mocked(authApi.whoami)
const mockUpdateMe = vi.mocked(authApi.updateMe)

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false })
})

describe('AuthPage', () => {
  it('renders Qlee ID title', async () => {
    render(<AuthPage />)
    await waitFor(() => {
      expect(screen.getByText('Qlee')).toBeInTheDocument()
      expect(screen.getByText('ID')).toBeInTheDocument()
    })
  })

  it('renders phone/email tabs', async () => {
    render(<AuthPage />)
    await waitFor(() => {
      expect(screen.getByText('Телефон')).toBeInTheDocument()
      expect(screen.getByText('Email')).toBeInTheDocument()
    })
  })

  it('renders Далее button', async () => {
    render(<AuthPage />)
    await waitFor(() => {
      expect(screen.getByText('Далее')).toBeInTheDocument()
    })
  })

  it('renders social login buttons (disabled)', async () => {
    render(<AuthPage />)
    await waitFor(() => {
      const buttons = screen.getAllByRole('button')
      const googleBtn = buttons.find(b => b.getAttribute('title') === 'Google — скоро')
      expect(googleBtn).toBeDefined()
      expect(googleBtn).toBeDisabled()
    })
  })

  it('switches to email mode', async () => {
    const user = userEvent.setup()
    render(<AuthPage />)

    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))

    expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument()
  })

  it('shows "или" divider', async () => {
    render(<AuthPage />)
    await waitFor(() => {
      expect(screen.getByText('или')).toBeInTheDocument()
    })
  })

  it('email mode → OTP flow for existing user', async () => {
    mockRequestEmailOtp.mockResolvedValue({ data: { success: true } } as never)
    mockVerifyEmailOtp.mockResolvedValue({
      data: { success: true, data: { accessToken: 'at', refreshToken: 'rt', newUser: false } },
    } as never)
    mockWhoami.mockResolvedValue({
      data: { success: true, data: { id: '1', role: 'CLIENT', status: 'ACTIVE', createdAt: '2024-01-01' } },
    } as never)

    const user = userEvent.setup()
    render(<AuthPage />)

    // Switch to email
    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))

    // Type email
    const emailInput = screen.getByPlaceholderText('you@example.com')
    await user.type(emailInput, 'test@example.com')

    // Click Далее
    await user.click(screen.getByText('Далее'))

    // Should transition to OTP step
    await waitFor(() => {
      expect(screen.getByText('Введите код')).toBeInTheDocument()
    })
    expect(mockRequestEmailOtp).toHaveBeenCalledWith('test@example.com')

    // Enter OTP
    const otpInput = screen.getByPlaceholderText('000000')
    await user.type(otpInput, '123456')
    await user.click(screen.getByText('Войти'))

    await waitFor(() => {
      expect(mockVerifyEmailOtp).toHaveBeenCalledWith('test@example.com', '123456')
    })

    // Should call whoami for existing user (no name step)
    await waitFor(() => {
      expect(mockWhoami).toHaveBeenCalled()
    })
  })

  it('new user → shows name step after OTP', async () => {
    mockRequestEmailOtp.mockResolvedValue({ data: { success: true } } as never)
    mockVerifyEmailOtp.mockResolvedValue({
      data: { success: true, data: { accessToken: 'at', refreshToken: 'rt', newUser: true } },
    } as never)

    const user = userEvent.setup()
    render(<AuthPage />)

    // Switch to email
    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))

    // Type email and submit
    const emailInput = screen.getByPlaceholderText('you@example.com')
    await user.type(emailInput, 'new@example.com')
    await user.click(screen.getByText('Далее'))

    await waitFor(() => expect(screen.getByText('Введите код')).toBeInTheDocument())

    // Enter OTP
    const otpInput = screen.getByPlaceholderText('000000')
    await user.type(otpInput, '123456')
    await user.click(screen.getByText('Войти'))

    // Should show name step
    await waitFor(() => {
      expect(screen.getByText('Как вас зовут?')).toBeInTheDocument()
      expect(screen.getByText('Это имя увидят мастера при записи')).toBeInTheDocument()
    })

    // whoami should NOT have been called yet
    expect(mockWhoami).not.toHaveBeenCalled()
  })

  it('name step → submitName calls updateMe', async () => {
    mockRequestEmailOtp.mockResolvedValue({ data: { success: true } } as never)
    mockVerifyEmailOtp.mockResolvedValue({
      data: { success: true, data: { accessToken: 'at', refreshToken: 'rt', newUser: true } },
    } as never)
    mockUpdateMe.mockResolvedValue({
      data: { success: true, data: { id: '1', name: 'Алиса', role: 'CLIENT', status: 'ACTIVE', createdAt: '2024-01-01' } },
    } as never)

    const user = userEvent.setup()
    render(<AuthPage />)

    // Go through email → OTP → name
    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))
    await user.type(screen.getByPlaceholderText('you@example.com'), 'new@example.com')
    await user.click(screen.getByText('Далее'))
    await waitFor(() => expect(screen.getByText('Введите код')).toBeInTheDocument())
    await user.type(screen.getByPlaceholderText('000000'), '123456')
    await user.click(screen.getByText('Войти'))

    // Wait for name step
    await waitFor(() => expect(screen.getByText('Как вас зовут?')).toBeInTheDocument())

    // Type name and submit
    const nameInput = screen.getByPlaceholderText('Ваше имя')
    await user.type(nameInput, 'Алиса')
    await user.click(screen.getByText('Продолжить'))

    await waitFor(() => {
      expect(mockUpdateMe).toHaveBeenCalledWith({ name: 'Алиса' })
    })
  })

  it('Telegram button → calls telegramIntent and shows OTP form', async () => {
    mockTelegramIntent.mockResolvedValue({
      data: { success: true, data: { sessionToken: 'sess-123', deepLink: 'https://t.me/QleeBot?start=login_sess-123', expiresInSeconds: 300 } },
    } as never)

    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    const user = userEvent.setup()
    render(<AuthPage />)

    // Click Telegram button
    await waitFor(() => {
      const buttons = screen.getAllByRole('button')
      const tgBtn = buttons.find(b => b.getAttribute('title') === 'Telegram')
      expect(tgBtn).toBeDefined()
    })
    const tgBtn = screen.getAllByRole('button').find(b => b.getAttribute('title') === 'Telegram')!
    await user.click(tgBtn)

    await waitFor(() => {
      expect(mockTelegramIntent).toHaveBeenCalled()
    })

    // Should open deep link
    expect(windowOpenSpy).toHaveBeenCalledWith('https://t.me/QleeBot?start=login_sess-123', '_blank')

    // Should show telegram OTP form
    await waitFor(() => {
      expect(screen.getByText('Введите код')).toBeInTheDocument()
      expect(screen.getByText(/Мы отправили 6-значный код в Telegram/)).toBeInTheDocument()
    })

    windowOpenSpy.mockRestore()
  })
})
