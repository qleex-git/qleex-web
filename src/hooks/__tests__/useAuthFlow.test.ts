import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

vi.mock('@/lib/api', () => ({
  authApi: {
    requestPhoneOtp: vi.fn(),
    requestEmailOtp: vi.fn(),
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

const setTokensMock = vi.fn()
const setUserMock = vi.fn()
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ setTokens: setTokensMock, setUser: setUserMock }),
}))

import { useAuthFlow } from '../useAuthFlow'
import { authApi } from '@/lib/api'
import { toast } from 'sonner'

beforeEach(() => {
  vi.clearAllMocks()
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
