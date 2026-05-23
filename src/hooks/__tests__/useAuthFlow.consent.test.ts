import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

vi.mock('@/lib/api', () => ({
  authApi: {
    requestPhoneOtp: vi.fn(),
    requestEmailOtp: vi.fn(),
    verifyPhoneOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
    telegramIntent: vi.fn(),
    telegramVerify: vi.fn(),
    completeRegistration: vi.fn(),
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

const setTokensMock = vi.fn()
const setUserMock = vi.fn()
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setTokens: setTokensMock, setUser: setUserMock }),
}))

import { useAuthFlow } from '../useAuthFlow'
import { authApi } from '@/lib/api'
import { consentApi } from '@/lib/consent-api'
import { toast } from 'sonner'

beforeEach(() => {
  vi.clearAllMocks()
  // Two-stage registration flag ON for this file.
  vi.stubEnv('NEXT_PUBLIC_SPLIT_CONSENT_ENABLED', 'true')
  vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

// ── Helpers ────────────────────────────────────────────────────────────────

function pendingResponse(token = 'opaque-pending-token-43-chars-aaaaaaaaaaaaaa', expiresInSeconds = 600) {
  return {
    data: {
      data: {
        result: 'registration_pending',
        pendingRegistration: { pendingToken: token, expiresInSeconds },
        next: 'consent',
      },
    },
  }
}

function authenticatedResponse(opts: { newUser?: boolean; next?: 'name' | 'home' } = {}) {
  return {
    data: {
      data: {
        result: 'authenticated',
        accessToken: 'at',
        refreshToken: 'rt',
        tokenType: 'Bearer',
        newUser: opts.newUser ?? false,
        next: opts.next ?? (opts.newUser ? 'name' : 'home'),
      },
    },
  }
}

async function runOtpToConsent(result: ReturnType<typeof renderHook<ReturnType<typeof useAuthFlow>, never>>['result']) {
  // Drive the hook into the OTP step then submit code "123456". Switch to
  // 'email' mode explicitly — default is 'phone' when phone-auth flag is on,
  // which would route submitOtp to verifyPhoneOtp instead of verifyEmailOtp.
  act(() => result.current.switchMode('email'))
  await act(async () => {
    await result.current.submitEmail({ email: 'u@example.com' })
  })
  await act(async () => {
    await result.current.submitOtp({ code: '123456' })
  })
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('useAuthFlow — split-consent flow', () => {
  it('verify response with result=registration_pending → step transitions to consent + pendingToken stored', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse() as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)

    expect(result.current.step).toBe('consent')
    // Tokens NOT set — pending flow defers session creation until /complete.
    expect(setTokensMock).not.toHaveBeenCalled()
  })

  it('verify carries NO registrationData when split-consent flag is ON', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(authenticatedResponse({ newUser: false }) as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)

    // 4th argument (registrationData) should be undefined per plan AD-1.
    const call = vi.mocked(authApi.verifyEmailOtp).mock.calls[0]
    expect(call).toBeDefined()
    expect(call![3]).toBeUndefined()
  })

  it('verify response with result=authenticated + newUser:false → existing-user fast path (no consent)', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(authenticatedResponse({ newUser: false }) as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)
    vi.mocked(authApi.whoami).mockResolvedValue({ data: { data: { id: 'u' } } } as unknown as Awaited<ReturnType<typeof authApi.whoami>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)

    expect(setTokensMock).toHaveBeenCalledWith('at', 'rt')
    expect(result.current.step).not.toBe('consent')
  })

  it('submitConsent calls completeRegistration with stored pendingToken + regData + marketingOptIn', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse('TOK') as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)
    vi.mocked(authApi.completeRegistration).mockResolvedValue(authenticatedResponse({ newUser: true, next: 'name' }) as unknown as Awaited<ReturnType<typeof authApi.completeRegistration>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)

    // Simulate the consent checkboxes being ticked.
    act(() => {
      result.current.setLegalAcceptance({
        acceptances: ['t', 'p', 'pd'],
        ageDeclared: true,
        marketingOptIn: true,
        ready: true,
      })
    })
    await act(async () => {
      await result.current.submitConsent()
    })

    expect(vi.mocked(authApi.completeRegistration)).toHaveBeenCalledTimes(1)
    const call = vi.mocked(authApi.completeRegistration).mock.calls[0]
    expect(call).toBeDefined()
    const [pendingTokenArg, regDataArg, marketingArg] = call!
    expect(pendingTokenArg).toBe('TOK')
    expect(regDataArg.acceptances).toEqual(['t', 'p', 'pd'])
    expect(regDataArg.ageDeclared).toBe(true)
    expect(marketingArg).toBe(true)
    // After consent → step 'name'.
    expect(result.current.step).toBe('name')
    expect(setTokensMock).toHaveBeenCalledWith('at', 'rt')
  })

  it('submitConsent — marketing opt-in is NOT separately fire-and-forget POSTed (it rides in /complete body)', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse('TOK') as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)
    vi.mocked(authApi.completeRegistration).mockResolvedValue(authenticatedResponse({ newUser: true }) as unknown as Awaited<ReturnType<typeof authApi.completeRegistration>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)
    act(() => {
      result.current.setLegalAcceptance({
        acceptances: ['t', 'p', 'pd'],
        ageDeclared: true,
        marketingOptIn: true,
        ready: true,
      })
    })
    await act(async () => {
      await result.current.submitConsent()
    })

    // Plan AD-8: marketing rides in /complete body, no separate consentApi POST.
    expect(vi.mocked(consentApi.updateAuth)).not.toHaveBeenCalled()
  })

  it('submitConsent rejects when legalAcceptance is incomplete', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse() as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)
    // ready = false (default).
    await act(async () => { await result.current.submitConsent() })

    expect(vi.mocked(authApi.completeRegistration)).not.toHaveBeenCalled()
    expect(vi.mocked(toast.error)).toHaveBeenCalled()
  })

  it('submitConsent on REGISTRATION_PENDING_EXPIRED → reset pendingToken + bounce to identifier', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse() as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)
    vi.mocked(authApi.completeRegistration).mockRejectedValue({
      response: { data: { error: { code: 'REGISTRATION_PENDING_EXPIRED' } } },
    })

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)
    act(() => {
      result.current.setLegalAcceptance({
        acceptances: ['t', 'p', 'pd'],
        ageDeclared: true,
        marketingOptIn: false,
        ready: true,
      })
    })
    await act(async () => { await result.current.submitConsent() })

    expect(result.current.step).toBe('identifier')
    expect(vi.mocked(toast.error)).toHaveBeenCalled()
  })

  it('handleConsentBack clears pendingToken and returns to identifier', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse() as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)
    expect(result.current.step).toBe('consent')

    act(() => { result.current.handleConsentBack() })
    expect(result.current.step).toBe('identifier')
  })

  it('reset() clears pendingToken + legalAcceptance', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(pendingResponse() as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)

    const { result } = renderHook(() => useAuthFlow())
    await runOtpToConsent(result)
    act(() => { result.current.reset() })

    expect(result.current.step).toBe('identifier')
    expect(result.current.legalAcceptance.ready).toBe(false)
  })
})

describe('useAuthFlow — split-consent flag OFF (legacy)', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
    vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
    vi.stubEnv('NEXT_PUBLIC_SPLIT_CONSENT_ENABLED', 'false')
  })

  it('verify carries registrationData (legacy behaviour)', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(authenticatedResponse({ newUser: false }) as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)
    vi.mocked(authApi.whoami).mockResolvedValue({ data: { data: { id: 'u' } } } as unknown as Awaited<ReturnType<typeof authApi.whoami>>)

    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.switchMode('email'))
    await act(async () => { await result.current.submitEmail({ email: 'u@example.com' }) })
    await act(async () => { await result.current.submitOtp({ code: '123456' }) })

    // 4th argument should be a regData object, not undefined.
    const args = vi.mocked(authApi.verifyEmailOtp).mock.calls[0]
    expect(args).toBeDefined()
    expect(args![3]).toBeDefined()
    expect(args![3]).toMatchObject({ acceptances: expect.any(Array), ageDeclared: expect.any(Boolean) })
  })

  it('marketing opt-in still fire-and-forget on legacy path', async () => {
    vi.mocked(authApi.requestEmailOtp).mockResolvedValue({ data: {} } as unknown as Awaited<ReturnType<typeof authApi.requestEmailOtp>>)
    vi.mocked(authApi.verifyEmailOtp).mockResolvedValue(authenticatedResponse({ newUser: true }) as unknown as Awaited<ReturnType<typeof authApi.verifyEmailOtp>>)

    const { result } = renderHook(() => useAuthFlow())
    act(() => result.current.switchMode('email'))
    act(() => {
      result.current.setLegalAcceptance({
        acceptances: ['t', 'p', 'pd'],
        ageDeclared: true,
        marketingOptIn: true,
        ready: true,
      })
    })
    await act(async () => { await result.current.submitEmail({ email: 'u@example.com' }) })
    await act(async () => { await result.current.submitOtp({ code: '123456' }) })

    expect(vi.mocked(consentApi.updateAuth)).toHaveBeenCalledWith({ marketing: 'GRANTED' })
  })
})
