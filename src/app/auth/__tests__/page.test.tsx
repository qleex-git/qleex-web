import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { HostContextProvider } from '@/hooks/useHostContext'

const mockReplace = vi.fn()
let mockSearchParams = new URLSearchParams('returnTo=/masters')

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/auth',
  useSearchParams: () => mockSearchParams,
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

const mockRequestEmailOtp = vi.mocked(authApi.requestEmailOtp)
const mockVerifyEmailOtp = vi.mocked(authApi.verifyEmailOtp)
const mockVerifyPhoneOtp = vi.mocked(authApi.verifyPhoneOtp)
const mockTelegramIntent = vi.mocked(authApi.telegramIntent)
const mockTelegramVerify = vi.mocked(authApi.telegramVerify)
const mockWhoami = vi.mocked(authApi.whoami)
const mockUpdateMe = vi.mocked(authApi.updateMe)

function renderWithCtx(ctx = 'dev') {
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(AuthPage)
    )
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockReplace.mockClear()
  mockSearchParams = new URLSearchParams('returnTo=/masters')
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false })
})

describe('AuthPage', () => {
  it('renders Qleex ID title', async () => {
    renderWithCtx()
    await waitFor(() => {
      expect(screen.getByText('Qleex')).toBeInTheDocument()
      expect(screen.getByText('ID')).toBeInTheDocument()
    })
  })

  it('renders phone/email tabs', async () => {
    renderWithCtx()
    await waitFor(() => {
      expect(screen.getByText('Телефон')).toBeInTheDocument()
      expect(screen.getByText('Email')).toBeInTheDocument()
    })
  })

  it('renders Далее button on client ctx', async () => {
    renderWithCtx()
    await waitFor(() => {
      expect(screen.getByText('Далее')).toBeInTheDocument()
    })
  })

  it('renders "Войти в кабинет" button on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Войти в кабинет')).toBeInTheDocument()
    })
  })

  it('renders social login buttons (disabled)', async () => {
    renderWithCtx()
    await waitFor(() => {
      const buttons = screen.getAllByRole('button')
      const googleBtn = buttons.find(b => b.getAttribute('title') === 'Google — скоро')
      expect(googleBtn).toBeDefined()
      expect(googleBtn).toBeDisabled()
    })
  })

  it('switches to email mode', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))

    expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument()
  })

  it('shows "или" divider', async () => {
    renderWithCtx()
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
    renderWithCtx()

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
    expect(mockRequestEmailOtp).toHaveBeenCalledWith('test@example.com', null)

    // Enter OTP — auto-submits when 6 digits entered
    const otpInput = screen.getByPlaceholderText('000000')
    await user.type(otpInput, '123456')

    await waitFor(() => {
      expect(mockVerifyEmailOtp).toHaveBeenCalledWith('test@example.com', '123456', 'CLIENT')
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
    renderWithCtx()

    // Switch to email
    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))

    // Type email and submit
    const emailInput = screen.getByPlaceholderText('you@example.com')
    await user.type(emailInput, 'new@example.com')
    await user.click(screen.getByText('Далее'))

    await waitFor(() => expect(screen.getByText('Введите код')).toBeInTheDocument())

    // Enter OTP — auto-submits when 6 digits entered
    const otpInput = screen.getByPlaceholderText('000000')
    await user.type(otpInput, '123456')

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
    renderWithCtx()

    // Go through email → OTP → name (auto-submit on 6 digits)
    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))
    await user.type(screen.getByPlaceholderText('you@example.com'), 'new@example.com')
    await user.click(screen.getByText('Далее'))
    await waitFor(() => expect(screen.getByText('Введите код')).toBeInTheDocument())
    await user.type(screen.getByPlaceholderText('000000'), '123456')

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
      data: { success: true, data: { sessionToken: 'sess-123', deepLink: 'https://t.me/QleexBot?start=login_sess-123', expiresInSeconds: 300 } },
    } as never)

    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    const user = userEvent.setup()
    renderWithCtx()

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
    expect(windowOpenSpy).toHaveBeenCalledWith('https://t.me/QleexBot?start=login_sess-123', '_blank')

    // Should show telegram OTP form
    await waitFor(() => {
      expect(screen.getByText('Введите код')).toBeInTheDocument()
      expect(screen.getByText(/Мы отправили 6-значный код в Telegram/)).toBeInTheDocument()
    })

    windowOpenSpy.mockRestore()
  })
})

describe('AuthPage — master registration context', () => {
  it('renders PRO badge with bg-orange-500 on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      const badge = screen.getByText('PRO')
      expect(badge).toBeInTheDocument()
      expect(badge.className).toContain('bg-orange-500')
    })
  })

  it('renders ID badge on client ctx (not PRO)', async () => {
    renderWithCtx('client')
    await waitFor(() => {
      expect(screen.getByText('ID')).toBeInTheDocument()
      expect(screen.queryByText('PRO')).not.toBeInTheDocument()
    })
  })

  it('renders master benefits list on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Записи и расписание')).toBeInTheDocument()
      expect(screen.getByText('Напоминания клиентам')).toBeInTheDocument()
      expect(screen.getByText('Профиль и портфолио')).toBeInTheDocument()
    })
  })

  it('does not render master benefits on client ctx', async () => {
    renderWithCtx('client')
    await waitFor(() => {
      expect(screen.getByText('ID')).toBeInTheDocument()
    })
    expect(screen.queryByText('Записи и расписание')).not.toBeInTheDocument()
  })

  it('verifyEmailOtp is called with MASTER context on master ctx', async () => {
    mockRequestEmailOtp.mockResolvedValue({ data: { success: true } } as never)
    mockVerifyEmailOtp.mockResolvedValue({
      data: { success: true, data: { accessToken: 'at', refreshToken: 'rt', newUser: false } },
    } as never)
    mockWhoami.mockResolvedValue({
      data: { success: true, data: { id: '1', role: 'MASTER', status: 'ACTIVE', createdAt: '2024-01-01' } },
    } as never)

    const user = userEvent.setup()
    renderWithCtx('master')

    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))
    await user.type(screen.getByPlaceholderText('you@example.com'), 'master@example.com')
    await user.click(screen.getByText('Войти в кабинет'))
    await waitFor(() => expect(screen.getByText('Введите код')).toBeInTheDocument())
    await user.type(screen.getByPlaceholderText('000000'), '123456')

    await waitFor(() => {
      expect(mockVerifyEmailOtp).toHaveBeenCalledWith('master@example.com', '123456', 'MASTER')
    })
  })

  it('telegramIntent is called with MASTER context on master ctx', async () => {
    mockTelegramIntent.mockResolvedValue({
      data: { success: true, data: { sessionToken: 'sess-m', deepLink: 'https://t.me/QleexProBot?start=login_sess-m', expiresInSeconds: 300 } },
    } as never)
    vi.spyOn(window, 'open').mockImplementation(() => null)

    const user = userEvent.setup()
    renderWithCtx('master')

    await waitFor(() => {
      expect(screen.getByTitle('Telegram')).toBeInTheDocument()
    })
    await user.click(screen.getByTitle('Telegram'))

    await waitFor(() => {
      expect(mockTelegramIntent).toHaveBeenCalledWith('MASTER')
    })
  })

  it('telegramVerify is called WITHOUT context (session.botContext)', async () => {
    mockTelegramIntent.mockResolvedValue({
      data: { success: true, data: { sessionToken: 'sess-m', deepLink: 'https://t.me/QleexProBot?start=login_sess-m', expiresInSeconds: 300 } },
    } as never)
    mockTelegramVerify.mockResolvedValue({
      data: { success: true, data: { accessToken: 'at', refreshToken: 'rt', newUser: false } },
    } as never)
    mockWhoami.mockResolvedValue({
      data: { success: true, data: { id: '1', role: 'MASTER', status: 'ACTIVE', createdAt: '2024-01-01' } },
    } as never)
    vi.spyOn(window, 'open').mockImplementation(() => null)

    const user = userEvent.setup()
    renderWithCtx('master')

    await waitFor(() => expect(screen.getByTitle('Telegram')).toBeInTheDocument())
    await user.click(screen.getByTitle('Telegram'))
    await waitFor(() => expect(screen.getByText(/Мы отправили 6-значный код в Telegram/)).toBeInTheDocument())
    await user.type(screen.getByPlaceholderText('000000'), '654321')

    await waitFor(() => {
      expect(mockTelegramVerify).toHaveBeenCalledWith('sess-m', '654321')
    })
    // Explicitly check no third argument (no context)
    expect(mockTelegramVerify.mock.calls[0]).toHaveLength(2)
  })
})

describe('AuthPage — host-aware UI', () => {
  it('renders subtitle "Войдите, чтобы продолжить" on dev ctx', async () => {
    renderWithCtx('dev')
    await waitFor(() => {
      expect(screen.getByText('Войдите, чтобы продолжить')).toBeInTheDocument()
    })
  })

  it('renders subtitle "Вход для мастеров" on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Вход для мастеров')).toBeInTheDocument()
    })
  })

  it('renders subtitle "Администрирование" on admin ctx', async () => {
    renderWithCtx('admin')
    await waitFor(() => {
      expect(screen.getByText('Администрирование')).toBeInTheDocument()
    })
  })

  it('shows "Вы мастер?" link on dev ctx', async () => {
    renderWithCtx('dev')
    await waitFor(() => {
      expect(screen.getByText('Вы мастер?')).toBeInTheDocument()
      expect(screen.getByText('Войти как мастер')).toBeInTheDocument()
    })
  })

  it('shows "Вы клиент?" link on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Вы клиент?')).toBeInTheDocument()
      expect(screen.getByText('Запись к мастеру')).toBeInTheDocument()
    })
  })

  it('does not show "Вы мастер?" on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Вход для мастеров')).toBeInTheDocument()
    })
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
  })

  it('does not show cross-links on admin ctx', async () => {
    renderWithCtx('admin')
    await waitFor(() => {
      expect(screen.getByText('Администрирование')).toBeInTheDocument()
    })
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
    expect(screen.queryByText('Вы клиент?')).not.toBeInTheDocument()
  })
})

describe('AuthPage — returnTo sanitization', () => {
  it('sanitizes absolute URL returnTo → uses default redirect', async () => {
    mockSearchParams = new URLSearchParams('returnTo=https://evil.com')
    renderWithCtx('dev')
    // Default redirect for dev is /masters
    await waitFor(() => {
      expect(screen.getByText('Qleex')).toBeInTheDocument()
    })
    // Back button should navigate to /masters (sanitized default)
    const backBtn = screen.getByLabelText('Назад')
    await userEvent.click(backBtn)
    expect(mockReplace).toHaveBeenCalledWith('/masters')
  })

  it('reads from param as fallback (backwards compat)', async () => {
    mockSearchParams = new URLSearchParams('from=/bookings')
    renderWithCtx('dev')
    await waitFor(() => {
      expect(screen.getByText('Qleex')).toBeInTheDocument()
    })
    const backBtn = screen.getByLabelText('Назад')
    await userEvent.click(backBtn)
    expect(mockReplace).toHaveBeenCalledWith('/bookings')
  })

  it('returnTo has priority over from when both present', async () => {
    mockSearchParams = new URLSearchParams('returnTo=/profile&from=/bookings')
    renderWithCtx('dev')
    await waitFor(() => {
      expect(screen.getByText('Qleex')).toBeInTheDocument()
    })
    const backBtn = screen.getByLabelText('Назад')
    await userEvent.click(backBtn)
    expect(mockReplace).toHaveBeenCalledWith('/profile')
  })

  it('master ctx: disallowed returnTo=/masters falls back to /dashboard', async () => {
    mockSearchParams = new URLSearchParams('returnTo=/masters')
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Вход для мастеров')).toBeInTheDocument()
    })
    const backBtn = screen.getByLabelText('Назад')
    await userEvent.click(backBtn)
    expect(mockReplace).toHaveBeenCalledWith('/dashboard')
  })
})
