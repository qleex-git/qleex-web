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

const LEGAL_DOCS = [
  { id: 'terms-id', type: 'TERMS', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/terms', contentHash: 'h' },
  { id: 'privacy-id', type: 'PRIVACY', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/privacy', contentHash: 'h' },
  { id: 'pd-id', type: 'PD_CONSENT', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/legal/pd-consent', contentHash: 'h' },
  { id: 'age-id', type: 'AGE_DECLARATION', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/legal/age', contentHash: 'h' },
]

vi.mock('@/lib/api/legal', () => ({
  legalApi: {
    listCurrentDocuments: vi.fn(() => Promise.resolve(LEGAL_DOCS)),
  },
}))

async function acceptAllLegal(user: ReturnType<typeof userEvent.setup>) {
  await waitFor(() => {
    expect(screen.getByTestId('legal-checkbox-terms')).toBeEnabled()
  })
  await user.click(screen.getByTestId('legal-checkbox-terms'))
  await user.click(screen.getByTestId('legal-checkbox-privacy'))
  await user.click(screen.getByTestId('legal-checkbox-pd_consent'))
  await user.click(screen.getByTestId('legal-checkbox-age_declaration'))
}

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/auth-session', () => ({
  createSession: vi.fn(() => Promise.resolve()),
  destroySession: vi.fn(() => Promise.resolve()),
}))

import AuthPage from '../page'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const mockRequestEmailOtp = vi.mocked(authApi.requestEmailOtp)
const mockVerifyEmailOtp = vi.mocked(authApi.verifyEmailOtp)
const mockTelegramIntent = vi.mocked(authApi.telegramIntent)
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
  useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false })
  // Phone-auth is currently gated OFF by default in prod via
  // NEXT_PUBLIC_PHONE_AUTH_ENABLED. This file's legacy assertions all assume
  // the phone tab is visible (mode-tab + "Телефон" text). Pin the flag ON for
  // the file so they keep covering the phone path — when the flag flips back
  // ON in prod, these tests stay green without churn. The flag-off DOM
  // assertions live in e2e/auth-email-only.spec.ts.
  vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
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

  it('renders "Получить код" button on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Получить код')).toBeInTheDocument()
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

    // Tick the 4 mandatory legal checkboxes
    await acceptAllLegal(user)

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
      expect(mockVerifyEmailOtp).toHaveBeenCalledWith(
        'test@example.com',
        '123456',
        'CLIENT',
        expect.objectContaining({
          acceptances: expect.arrayContaining(['terms-id', 'privacy-id', 'pd-id', 'age-id']),
          ageDeclared: true,
        }),
      )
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

    // Type email + accept terms + submit
    const emailInput = screen.getByPlaceholderText('you@example.com')
    await user.type(emailInput, 'new@example.com')
    await acceptAllLegal(user)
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
    await acceptAllLegal(user)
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
      expect(mockUpdateMe).toHaveBeenCalledWith({
        name: 'Алиса',
        gender: 'NOT_SPECIFIED',
        birthDate: undefined,
      })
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
    expect(windowOpenSpy).toHaveBeenCalledWith('https://t.me/QleexBot?start=login_sess-123', '_blank', 'noopener,noreferrer')

    // Should show telegram OTP form
    await waitFor(() => {
      expect(screen.getByText('Введите код')).toBeInTheDocument()
      expect(screen.getByText(/Мы отправили 6-значный код в Telegram/)).toBeInTheDocument()
    })

    windowOpenSpy.mockRestore()
  })
})

describe('AuthPage — master registration context', () => {
  it('renders Master badge on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Master')).toBeInTheDocument()
    })
  })

  it('renders ID badge on client ctx (not Master)', async () => {
    renderWithCtx('client')
    await waitFor(() => {
      expect(screen.getByText('ID')).toBeInTheDocument()
      expect(screen.queryByText('Master')).not.toBeInTheDocument()
    })
  })

  it('renders master subtitle on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Портал для мастеров красоты')).toBeInTheDocument()
    })
  })

  it('does not render master subtitle on client ctx', async () => {
    renderWithCtx('client')
    await waitFor(() => {
      expect(screen.getByText('ID')).toBeInTheDocument()
    })
    expect(screen.queryByText('Портал для мастеров красоты')).not.toBeInTheDocument()
  })

  it('master ctx renders phone/email tabs and "Получить код" button', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Телефон')).toBeInTheDocument()
      expect(screen.getByText('Email')).toBeInTheDocument()
      expect(screen.getByText('Получить код')).toBeInTheDocument()
    })
  })

  it('master ctx shows "Вы клиент?" link', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Вы клиент?')).toBeInTheDocument()
    })
  })

  it('master ctx email placeholder is your@email.com', async () => {
    const user = userEvent.setup()
    renderWithCtx('master')
    await waitFor(() => expect(screen.getByText('Email')).toBeInTheDocument())
    await user.click(screen.getByText('Email'))
    expect(screen.getByPlaceholderText('your@email.com')).toBeInTheDocument()
  })
})

describe('AuthPage — host-aware UI', () => {
  it('renders subtitle "Войдите, чтобы продолжить" on dev ctx', async () => {
    renderWithCtx('dev')
    await waitFor(() => {
      expect(screen.getByText('Войдите, чтобы продолжить')).toBeInTheDocument()
    })
  })

  it('renders subtitle "Портал для мастеров красоты" on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Портал для мастеров красоты')).toBeInTheDocument()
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
    })
  })

  it('does not show "Вы мастер?" on master ctx', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Портал для мастеров красоты')).toBeInTheDocument()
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

  it('master ctx: renders MasterAuthPage (returnTo sanitized internally)', async () => {
    mockSearchParams = new URLSearchParams('returnTo=/masters')
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Портал для мастеров красоты')).toBeInTheDocument()
    })
  })
})
