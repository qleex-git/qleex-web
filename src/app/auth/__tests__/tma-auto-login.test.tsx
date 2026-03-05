import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

// Control TMA state per test
let mockTMAState = { isTMA: false as boolean | null, rawInitData: undefined as string | undefined }
vi.mock('@/hooks/useTelegramApp', () => ({
  useTMA: () => mockTMAState,
  TMAProvider: ({ children }: { children: React.ReactNode }) => children,
}))

const mockEnsureTelegramLoggedIn = vi.fn<(rawInitData: string) => Promise<boolean>>()
vi.mock('@/hooks/useTMAAutoLogin', () => ({
  ensureTelegramLoggedIn: (...args: [string]) => mockEnsureTelegramLoggedIn(...args),
}))

const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/auth',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useHostContext', () => ({
  useHostContext: () => 'client',
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/hooks/useScrollIntoViewOnFocus', () => ({
  useScrollIntoViewOnFocus: vi.fn(),
}))

// Store mock
const mockSetTokens = vi.fn()
const mockSetUser = vi.fn()
let mockIsAuthenticated = false
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    setTokens: mockSetTokens,
    setUser: mockSetUser,
    isAuthenticated: mockIsAuthenticated,
    accessToken: mockIsAuthenticated ? 'token' : null,
    hydrated: true,
  }),
}))

// Must import AFTER mocks
const { default: AuthPage } = await import('../page')

describe('TMA auto-login on auth page', () => {
  beforeEach(() => {
    mockTMAState = { isTMA: false, rawInitData: undefined }
    mockIsAuthenticated = false
    mockEnsureTelegramLoggedIn.mockReset()
    mockReplace.mockReset()
  })

  it('shows loading spinner during TMA auto-login', async () => {
    mockTMAState = { isTMA: true, rawInitData: 'init-data' }
    // Never resolves during this test
    mockEnsureTelegramLoggedIn.mockReturnValue(new Promise(() => {}))

    render(<AuthPage />)

    expect(screen.getByText('Входим...')).toBeInTheDocument()
  })

  it('shows fallback UI when TMA login fails', async () => {
    mockTMAState = { isTMA: true, rawInitData: 'init-data' }
    mockEnsureTelegramLoggedIn.mockResolvedValue(false)

    render(<AuthPage />)

    await act(async () => { await new Promise(r => setTimeout(r, 50)) })

    expect(screen.getByText('Не удалось войти')).toBeInTheDocument()
    expect(screen.getByText('Обновить')).toBeInTheDocument()
  })

  it('hides Telegram deep-link button when isTMA is true but login failed', async () => {
    mockTMAState = { isTMA: true, rawInitData: 'init-data' }
    mockEnsureTelegramLoggedIn.mockResolvedValue(false)

    render(<AuthPage />)

    await act(async () => { await new Promise(r => setTimeout(r, 50)) })

    // Fallback screen is shown, Telegram button not visible
    expect(screen.queryByTestId('auth-mode-telegram')).not.toBeInTheDocument()
  })

  it('shows normal auth form when not in TMA', () => {
    mockTMAState = { isTMA: false, rawInitData: undefined }

    render(<AuthPage />)

    expect(screen.getByTestId('auth-mode-telegram')).toBeInTheDocument()
    expect(screen.queryByText('Входим...')).not.toBeInTheDocument()
  })
})
