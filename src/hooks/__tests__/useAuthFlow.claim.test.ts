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
vi.mock('@/lib/consent-api', () => ({ consentApi: { updateAuth: vi.fn(() => Promise.resolve()) } }))

const setTokensMock = vi.fn()
const setUserMock = vi.fn()
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setTokens: setTokensMock, setUser: setUserMock }),
}))

import { useAuthFlow } from '../useAuthFlow'
import { authApi } from '@/lib/api'

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

function pendingResponse(claimableStub?: { name: string | null; bookingCount: number }) {
  return {
    data: {
      data: {
        result: 'registration_pending',
        pendingRegistration: { pendingToken: 'TOK', expiresInSeconds: 600 },
        next: 'consent',
        ...(claimableStub ? { claimableStub } : {}),
      },
    },
  }
}

type HookResult = ReturnType<typeof renderHook<ReturnType<typeof useAuthFlow>, never>>['result']

async function runPhoneOtp(result: HookResult, verifyResp: unknown) {
  vi.mocked(authApi.requestPhoneOtp).mockResolvedValue({ data: {} } as never)
  vi.mocked(authApi.verifyPhoneOtp).mockResolvedValue(verifyResp as never)
  act(() => {
    result.current.setPhone('+79991234567')
    result.current.setPhoneReady(true)
  })
  await act(async () => { await result.current.submitPhone() })
  await act(async () => { await result.current.submitOtp({ code: '123456' }) })
}

describe('useAuthFlow — T2.4 stub claim', () => {
  it('routes to the claim-stub step when a match is returned (flag on, phone path)', async () => {
    vi.stubEnv('NEXT_PUBLIC_STUB_CLAIM_ENABLED', 'true')
    const { result } = renderHook(() => useAuthFlow())
    await runPhoneOtp(result, pendingResponse({ name: 'Аня', bookingCount: 2 }))

    expect(result.current.step).toBe('claim-stub')
    expect(result.current.claimableStub).toEqual({ name: 'Аня', bookingCount: 2 })
  })

  it('«Да» → consent, then completeRegistration is called with claimStub=true', async () => {
    vi.stubEnv('NEXT_PUBLIC_STUB_CLAIM_ENABLED', 'true')
    vi.mocked(authApi.completeRegistration).mockResolvedValue({
      data: { data: { result: 'authenticated', accessToken: 'at', refreshToken: 'rt', tokenType: 'Bearer', newUser: true, next: 'name' } },
    } as never)
    const { result } = renderHook(() => useAuthFlow())
    await runPhoneOtp(result, pendingResponse({ name: 'Аня', bookingCount: 2 }))

    act(() => result.current.confirmClaim(true))
    expect(result.current.step).toBe('consent')

    act(() => result.current.setLegalAcceptance({ acceptances: ['t', 'p', 'pd'], ageDeclared: true, marketingOptIn: false, ready: true }))
    await act(async () => { await result.current.submitConsent() })

    const call = vi.mocked(authApi.completeRegistration).mock.calls[0]
    expect(call).toBeDefined()
    expect(call![3]).toBe(true) // claimStub
  })

  it('«Нет» → consent, then completeRegistration is called with claimStub=false', async () => {
    vi.stubEnv('NEXT_PUBLIC_STUB_CLAIM_ENABLED', 'true')
    vi.mocked(authApi.completeRegistration).mockResolvedValue({
      data: { data: { result: 'authenticated', accessToken: 'at', refreshToken: 'rt', tokenType: 'Bearer', newUser: true, next: 'name' } },
    } as never)
    const { result } = renderHook(() => useAuthFlow())
    await runPhoneOtp(result, pendingResponse({ name: 'Аня', bookingCount: 2 }))

    act(() => result.current.confirmClaim(false))
    act(() => result.current.setLegalAcceptance({ acceptances: ['t', 'p', 'pd'], ageDeclared: true, marketingOptIn: false, ready: true }))
    await act(async () => { await result.current.submitConsent() })

    const call = vi.mocked(authApi.completeRegistration).mock.calls[0]
    expect(call![3]).toBe(false)
  })

  it('skips the claim step when the flag is OFF even if a match is returned', async () => {
    // NEXT_PUBLIC_STUB_CLAIM_ENABLED not set → off
    const { result } = renderHook(() => useAuthFlow())
    await runPhoneOtp(result, pendingResponse({ name: 'Аня', bookingCount: 2 }))

    expect(result.current.step).toBe('consent')
    expect(result.current.claimableStub).toBeNull()
  })

  it('goes straight to consent when no claimable record matched (flag on, no preview)', async () => {
    vi.stubEnv('NEXT_PUBLIC_STUB_CLAIM_ENABLED', 'true')
    const { result } = renderHook(() => useAuthFlow())
    await runPhoneOtp(result, pendingResponse(/* no claimableStub */))

    expect(result.current.step).toBe('consent')
  })
})
