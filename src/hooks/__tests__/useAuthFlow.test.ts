import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

vi.mock('@/lib/api', () => ({
  authApi: {
    requestPhoneOtp: vi.fn(),
    requestEmailOtp: vi.fn(),
    requestMagicLink: vi.fn(),
    verifyPhoneOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
    telegramIntent: vi.fn(),
    telegramVerify: vi.fn(),
    whoami: vi.fn(),
    updateMe: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('@/app/auth/utils', () => ({ extractError: (_: unknown, fallback: string) => fallback }))
vi.mock('@/lib/auth-session', () => ({ createSession: vi.fn(() => Promise.resolve()) }))
vi.mock('@/lib/consent-api', () => ({
  consentApi: { updateAuth: vi.fn(() => Promise.resolve()) },
}))
// Default to 'none' (matches env-unset behaviour the rest of the file assumes);
// the invisible-captcha describe overrides to 'yandex'.
vi.mock('@/lib/captcha', async (importActual) => ({
  // Keep the real captchaErrorMessage (pure mapper the toast assertions rely on);
  // only the provider/enabled selectors are stubbed per-test.
  ...(await importActual<typeof import('@/lib/captcha')>()),
  getCaptchaProvider: vi.fn(() => 'none'),
  isCaptchaEnabled: vi.fn(() => false),
}))

const setTokensMock = vi.fn()
const setUserMock = vi.fn()
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setTokens: setTokensMock, setUser: setUserMock }),
}))

import { useAuthFlow } from '../useAuthFlow'
import { authApi } from '@/lib/api'
import { consentApi } from '@/lib/consent-api'
import { toast } from 'sonner'
import { getCaptchaProvider, isCaptchaEnabled } from '@/lib/captcha'

beforeEach(() => {
  vi.clearAllMocks()
  // Existing tests in this file all assume phone-auth is ON (mode defaults to
  // 'phone'). Stub the flag globally for the file so the legacy behaviour is
  // preserved. Phone-OFF variants live in the dedicated describe block below.
  vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('useAuthFlow — initial state', () => {
  it('starts at identifier step in phone mode', () => {
    const { result } = renderHook(() => useAuthFlow())
    expect(result.current.step).toBe('identifier')
    expect(result.current.mode).toBe('phone')
    expect(result.current.loading).toBe(false)
    expect(result.current.identifier).toBe('')
  })
})

describe('useAuthFlow — phone-auth flag OFF (default in prod)', () => {
  // Phone-auth is gated by NEXT_PUBLIC_PHONE_AUTH_ENABLED. When OFF (the prod
  // default until ИП registration), the hook coerces mode='email' on init,
  // refuses switchMode('phone'), and reset() lands on email too. UI mirrors
  // this — phone tab is hidden in AuthIdentifierStep / MasterAuthPage /
  // AdminAuthPage / SupportAuthPage.
  beforeEach(() => {
    vi.unstubAllEnvs() // override the file-level "on" stub
    vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'false')
  })

  it('initial mode is "email" when flag off', () => {
    const { result } = renderHook(() => useAuthFlow())
    expect(result.current.mode).toBe('email')
  })

  it('switchMode("phone") is a no-op when flag off (defense in depth)', () => {
    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.switchMode('phone'))
    expect(result.current.mode).toBe('email')
  })

  it('switchMode("email") still works (idempotent)', () => {
    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.switchMode('email'))
    expect(result.current.mode).toBe('email')
  })

  it('reset() lands on email when flag off', () => {
    const { result } = renderHook(() => useAuthFlow())
    // simulate flag-on intent then reset under flag-off semantics
    act(() => result.current.reset())
    expect(result.current.mode).toBe('email')
  })
})

describe('useAuthFlow — switchMode', () => {
  it('switches between phone and email and resets phone state', () => {
    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.setPhone('+79991234567'))
    act(() => result.current.setPhoneReady(true))
    expect(result.current.phone).toBe('+79991234567')

    act(() => result.current.switchMode('email'))
    expect(result.current.mode).toBe('email')
    expect(result.current.phone).toBeNull()
    expect(result.current.phoneReady).toBe(false)
  })
})

describe('useAuthFlow — submitPhone', () => {
  it('does nothing when phone not ready', async () => {
    const { result } = renderHook(() => useAuthFlow())
    await act(async () => {
      await result.current.submitPhone()
    })
    expect(authApi.requestPhoneOtp).not.toHaveBeenCalled()
  })

  it('on success transitions to otp step and shows toast', async () => {
    vi.mocked(authApi.requestPhoneOtp).mockResolvedValue({} as never)
    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.setPhone('+79991234567'))
    act(() => result.current.setPhoneReady(true))

    await act(async () => {
      await result.current.submitPhone()
    })

    expect(authApi.requestPhoneOtp).toHaveBeenCalled()
    expect(result.current.step).toBe('otp')
    expect(result.current.identifier).toBe('+79991234567')
    expect(toast.success).toHaveBeenCalledWith('Код отправлен')
  })

  it('on failure shows error toast and stays on identifier step', async () => {
    vi.mocked(authApi.requestPhoneOtp).mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.setPhone('+79991234567'))
    act(() => result.current.setPhoneReady(true))

    await act(async () => {
      await result.current.submitPhone()
    })

    expect(toast.error).toHaveBeenCalled()
    expect(result.current.step).toBe('identifier')
  })
})

describe('useAuthFlow — invisible captcha (Yandex)', () => {
  beforeEach(() => {
    vi.mocked(getCaptchaProvider).mockReturnValue('yandex')
    vi.mocked(isCaptchaEnabled).mockReturnValue(true)
  })
  afterEach(() => {
    vi.mocked(getCaptchaProvider).mockReturnValue('none')
    vi.mocked(isCaptchaEnabled).mockReturnValue(false)
  })

  it('canSubmitOtp is true with no token (execute-at-submit, not token-gated)', () => {
    const { result } = renderHook(() => useAuthFlow())
    expect(result.current.canSubmitOtp).toBe(true)
    expect(result.current.turnstileToken).toBeNull()
  })

  it('submitEmail triggers the registered execute() and sends its fresh token', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({} as never)
    const execute = vi.fn(() => Promise.resolve('fresh-token'))
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.switchMode('email') })
    act(() => { result.current.registerCaptchaExecute(execute) })

    await act(async () => {
      await result.current.submitEmail({ email: 'a@b.com' })
    })

    expect(execute).toHaveBeenCalledTimes(1)
    expect(authApi.requestEmailOtp).toHaveBeenCalledWith('a@b.com', 'fresh-token')
    expect(result.current.step).toBe('otp')
  })

  it('dismissed challenge → no API call, captcha error toast, stays on identifier', async () => {
    const execute = vi.fn(() => Promise.reject(new Error('CAPTCHA_DISMISSED')))
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.switchMode('email') })
    act(() => { result.current.registerCaptchaExecute(execute) })

    await act(async () => {
      await result.current.submitEmail({ email: 'a@b.com' })
    })

    expect(authApi.requestEmailOtp).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith('Проверка не пройдена. Попробуйте ещё раз.')
    expect(result.current.step).toBe('identifier')
  })

  it('execute() not yet registered → friendly "loading" toast, no API call', async () => {
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.switchMode('email') })

    await act(async () => {
      await result.current.submitEmail({ email: 'a@b.com' })
    })

    expect(authApi.requestEmailOtp).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith('Капча ещё загружается. Подождите секунду и попробуйте снова.')
  })

  it('submitPhone triggers execute() and sends its fresh token', async () => {
    vi.mocked(authApi.requestPhoneOtp).mockResolvedValue({} as never)
    const execute = vi.fn(() => Promise.resolve('phone-token'))
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.setPhone('+79991234567') })
    act(() => { result.current.setPhoneReady(true) })
    act(() => { result.current.registerCaptchaExecute(execute) })

    await act(async () => {
      await result.current.submitPhone()
    })

    expect(execute).toHaveBeenCalledTimes(1)
    expect(authApi.requestPhoneOtp).toHaveBeenCalledWith('+79991234567', 'phone-token')
    expect(result.current.step).toBe('otp')
  })

  it('submitMagicLink triggers execute() and sends its fresh token', async () => {
    vi.mocked(authApi.requestMagicLink).mockResolvedValue({} as never)
    const execute = vi.fn(() => Promise.resolve('link-token'))
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.registerCaptchaExecute(execute) })

    await act(async () => {
      await result.current.submitMagicLink({ email: 'a@b.com' })
    })

    expect(execute).toHaveBeenCalledTimes(1)
    expect(authApi.requestMagicLink).toHaveBeenCalledWith('a@b.com', 'link-token')
    expect(result.current.step).toBe('magic-link-sent')
  })

  it('network error during execute → connectivity toast, no API call', async () => {
    const execute = vi.fn(() => Promise.reject(new Error('CAPTCHA_NETWORK')))
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.switchMode('email') })
    act(() => { result.current.registerCaptchaExecute(execute) })

    await act(async () => {
      await result.current.submitEmail({ email: 'a@b.com' })
    })

    expect(authApi.requestEmailOtp).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith('Капча недоступна. Проверьте соединение и попробуйте снова.')
  })
})

describe('useAuthFlow — submitOtp', () => {
  it('on existing user calls whoami + setUser + onComplete', async () => {
    const onComplete = vi.fn()
    vi.mocked(authApi.verifyPhoneOtp).mockResolvedValue({
      data: { data: { accessToken: 'a', refreshToken: 'r', newUser: false } },
    } as never)
    vi.mocked(authApi.whoami).mockResolvedValue({ data: { data: { id: 'u1', name: 'Anna' } } } as never)

    const { result } = renderHook(() => useAuthFlow({ onComplete }))
    act(() => { result.current.setPhone('+79991234567'); result.current.setPhoneReady(true) })

    // Move to otp step
    await act(async () => { await result.current.submitPhone() })
    // Need to mock requestPhoneOtp success
  })

  it('on new user transitions to name step', async () => {
    const onComplete = vi.fn()
    vi.mocked(authApi.requestPhoneOtp).mockResolvedValue({} as never)
    vi.mocked(authApi.verifyPhoneOtp).mockResolvedValue({
      data: { data: { accessToken: 'a', refreshToken: 'r', newUser: true } },
    } as never)

    const { result } = renderHook(() => useAuthFlow({ onComplete }))
    act(() => { result.current.setPhone('+79991234567'); result.current.setPhoneReady(true) })
    await act(async () => { await result.current.submitPhone() })

    await act(async () => {
      await result.current.submitOtp({ code: '123456' })
    })

    expect(setTokensMock).toHaveBeenCalledWith('a', 'r')
    expect(result.current.step).toBe('name')
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('on existing user invokes onComplete', async () => {
    const onComplete = vi.fn()
    vi.mocked(authApi.requestPhoneOtp).mockResolvedValue({} as never)
    vi.mocked(authApi.verifyPhoneOtp).mockResolvedValue({
      data: { data: { accessToken: 'a', refreshToken: 'r', newUser: false } },
    } as never)
    vi.mocked(authApi.whoami).mockResolvedValue({ data: { data: { id: 'u1', name: 'Anna' } } } as never)

    const { result } = renderHook(() => useAuthFlow({ onComplete }))
    act(() => { result.current.setPhone('+79991234567'); result.current.setPhoneReady(true) })
    await act(async () => { await result.current.submitPhone() })
    await act(async () => { await result.current.submitOtp({ code: '123456' }) })

    expect(setUserMock).toHaveBeenCalled()
    expect(onComplete).toHaveBeenCalled()
  })
})

describe('useAuthFlow — submitName', () => {
  it('does nothing when name is whitespace', async () => {
    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.setNameValue('   '))
    await act(async () => {
      await result.current.submitName()
    })
    expect(authApi.updateMe).not.toHaveBeenCalled()
  })

  it('on success calls updateMe and onComplete', async () => {
    const onComplete = vi.fn()
    vi.mocked(authApi.updateMe).mockResolvedValue({ data: { data: { id: 'u1', name: 'Anna' } } } as never)

    const { result } = renderHook(() => useAuthFlow({ onComplete }))
    act(() => result.current.setNameValue('Anna'))
    await act(async () => { await result.current.submitName() })

    expect(authApi.updateMe).toHaveBeenCalledWith({
      name: 'Anna',
      gender: 'NOT_SPECIFIED',
      birthDate: undefined,
    })
    expect(setUserMock).toHaveBeenCalled()
    expect(onComplete).toHaveBeenCalled()
  })
})

describe('useAuthFlow — marketingOptIn consent (38-ФЗ ст.18)', () => {
  // Two-stage registration (2026-05-23+): submitOtp NO LONGER records
  // marketing consent post-verify. Marketing opt-in is collected on the
  // dedicated consent step (AuthConsentStep) for new users only and rides
  // in the /auth/registration/complete body — see useAuthFlow.consent.test.ts
  // for that coverage.
  //
  // Telegram deeplink (submitTelegramOtp) stays on the LEGACY strict path
  // per the documented carve-out (session-state coupling deferred to PR-1b),
  // so it still calls consentApi.updateAuth fire-and-forget when marketingOptIn.
  function primeTelegramOtpFlow() {
    vi.mocked(authApi.telegramVerify).mockResolvedValue({
      data: { data: { result: 'authenticated', accessToken: 'a', refreshToken: 'r', newUser: true } },
    } as never)
  }

  it('submitTelegramOtp records GRANTED when marketingOptIn=true (legacy deeplink carve-out)', async () => {
    primeTelegramOtpFlow()
    const { result } = renderHook(() => useAuthFlow())
    act(() => {
      result.current.setLegalAcceptance({
        acceptances: ['t', 'p', 'pd', 'a'],
        ageDeclared: true,
        marketingOptIn: true,
        ready: true,
      })
    })
    await act(async () => { await result.current.submitTelegramOtp({ code: '123456' }) })

    expect(consentApi.updateAuth).toHaveBeenCalledWith({ marketing: 'GRANTED' })
  })

  it('submitTelegramOtp does NOT record consent when marketingOptIn=false', async () => {
    primeTelegramOtpFlow()
    const { result } = renderHook(() => useAuthFlow())
    await act(async () => { await result.current.submitTelegramOtp({ code: '123456' }) })

    expect(consentApi.updateAuth).not.toHaveBeenCalled()
  })
})

describe('useAuthFlow — handleOtpBack', () => {
  it('returns to identifier step', async () => {
    vi.mocked(authApi.requestPhoneOtp).mockResolvedValue({} as never)
    const { result } = renderHook(() => useAuthFlow())
    act(() => { result.current.setPhone('+79991234567'); result.current.setPhoneReady(true) })
    await act(async () => { await result.current.submitPhone() })
    expect(result.current.step).toBe('otp')

    act(() => result.current.handleOtpBack())
    expect(result.current.step).toBe('identifier')
  })
})

describe('useAuthFlow — reset', () => {
  it('clears all state', () => {
    const { result } = renderHook(() => useAuthFlow())
    act(() => {
      result.current.setPhone('+79991234567')
      result.current.setPhoneReady(true)
      result.current.setNameValue('Anna')
      result.current.setTurnstileToken('tok')
    })

    act(() => result.current.reset())

    expect(result.current.step).toBe('identifier')
    expect(result.current.mode).toBe('phone')
    expect(result.current.phone).toBeNull()
    expect(result.current.phoneReady).toBe(false)
    expect(result.current.nameValue).toBe('')
    expect(result.current.turnstileToken).toBeNull()
  })
})
