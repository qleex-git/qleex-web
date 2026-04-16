import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ensureTelegramLoggedIn, _resetLoginPromise } from '../useTMAAutoLogin'

const mockLoginTelegram = vi.fn()
const mockWhoami = vi.fn()
const mockSetTokens = vi.fn()
const mockSetUser = vi.fn()
const mockTrack = vi.fn()

vi.mock('@/lib/api', () => ({
  authApi: {
    loginTelegram: (...args: unknown[]) => mockLoginTelegram(...args),
    whoami: () => mockWhoami(),
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: {
    getState: () => ({
      setTokens: mockSetTokens,
      setUser: mockSetUser,
    }),
  },
}))

vi.mock('@/lib/analytics', () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}))

vi.mock('@/lib/auth-session', () => ({
  createSession: vi.fn(() => Promise.resolve()),
}))

describe('ensureTelegramLoggedIn', () => {
  beforeEach(() => {
    _resetLoginPromise()
    mockLoginTelegram.mockReset()
    mockWhoami.mockReset()
    mockSetTokens.mockReset()
    mockSetUser.mockReset()
    mockTrack.mockReset()
  })

  afterEach(() => {
    _resetLoginPromise()
  })

  it('logs in and returns true on success', async () => {
    mockLoginTelegram.mockResolvedValue({
      data: { data: { accessToken: 'at', refreshToken: 'rt', newUser: false } },
    })
    mockWhoami.mockResolvedValue({ data: { data: { id: '1', name: 'Test' } } })

    const result = await ensureTelegramLoggedIn('init-data')

    expect(result).toBe(true)
    expect(mockSetTokens).toHaveBeenCalledWith('at', 'rt')
    expect(mockSetUser).toHaveBeenCalledWith({ id: '1', name: 'Test' })
    expect(mockTrack).toHaveBeenCalledWith('auth_success', { mode: 'tma' })
  })

  it('single-flight: concurrent calls reuse same promise', async () => {
    let resolveLogin: (v: unknown) => void
    const loginPromise = new Promise((r) => { resolveLogin = r })
    mockLoginTelegram.mockReturnValue(loginPromise)
    mockWhoami.mockResolvedValue({ data: { data: { id: '1' } } })

    const p1 = ensureTelegramLoggedIn('init-data')
    const p2 = ensureTelegramLoggedIn('init-data')

    // Same promise reference
    expect(p1).toBe(p2)

    resolveLogin!({
      data: { data: { accessToken: 'at', refreshToken: 'rt', newUser: false } },
    })

    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1).toBe(true)
    expect(r2).toBe(true)
    expect(mockLoginTelegram).toHaveBeenCalledTimes(1)
  })

  it('returns false on API failure', async () => {
    mockLoginTelegram.mockRejectedValue(new Error('unauthorized'))

    const result = await ensureTelegramLoggedIn('bad-data')

    expect(result).toBe(false)
    expect(mockTrack).toHaveBeenCalledWith('tma_auto_login_failed')
  })

  it('skips whoami for new users', async () => {
    mockLoginTelegram.mockResolvedValue({
      data: { data: { accessToken: 'at', refreshToken: 'rt', newUser: true } },
    })

    const result = await ensureTelegramLoggedIn('init-data')

    expect(result).toBe(true)
    expect(mockSetTokens).toHaveBeenCalled()
    expect(mockWhoami).not.toHaveBeenCalled()
  })
})
