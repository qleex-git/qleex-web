import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import ProfileSecurityPage from '../page'

const mocks = vi.hoisted(() => ({
  requestChange: vi.fn(),
  confirmChange: vi.fn(),
  whoami: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
  setUser: vi.fn(),
  user: { id: 'u1', email: 'old@example.com' } as { id: string; email?: string } | null,
  isReady: true,
}))

vi.mock('@/lib/api/email', () => ({
  emailApi: {
    requestChange: mocks.requestChange,
    confirmChange: mocks.confirmChange,
  },
}))

vi.mock('@/lib/api', () => ({
  authApi: { whoami: mocks.whoami },
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => mocks.isReady,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: { user: typeof mocks.user; setUser: typeof mocks.setUser }) => unknown) => {
    const state = { user: mocks.user, setUser: mocks.setUser }
    return selector ? selector(state) : state
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: mocks.back }),
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('ProfileSecurityPage', () => {
  beforeEach(() => {
    mocks.requestChange.mockReset()
    mocks.confirmChange.mockReset()
    mocks.whoami.mockReset()
    mocks.push.mockReset()
    mocks.back.mockReset()
    mocks.setUser.mockReset()
    mocks.user = { id: 'u1', email: 'old@example.com' }
    mocks.isReady = true
    // The email-management surface is flag-gated (prod audit 2026-07-29): the backend
    // controller is @ConditionalOnProperty and 404s while the Phase-0 gate is closed.
    // These cases describe the ENABLED deployment; the disabled one is pinned below.
    vi.stubEnv('NEXT_PUBLIC_EMAIL_MANAGEMENT_ENABLED', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renders masked current email + change-trigger button when user has email', () => {
    render(<ProfileSecurityPage />, { wrapper })
    // Stage-1: email is masked (`o••@example.com`) — raw address no longer
    // appears over-the-shoulder. Assert on the testid + masked shape.
    const display = screen.getByTestId('security-email-display')
    expect(display.textContent).toContain('@example.com')
    expect(display.textContent).not.toContain('old@example.com')
    expect(screen.getByTestId('security-change-email-trigger')).toBeInTheDocument()
  })

  it('renders add-email button when user has no email', () => {
    mocks.user = { id: 'u1' }
    render(<ProfileSecurityPage />, { wrapper })
    expect(screen.getByText('Email не привязан')).toBeInTheDocument()
    expect(screen.getByTestId('security-add-email')).toBeInTheDocument()
    expect(screen.queryByTestId('security-change-email-trigger')).toBeNull()
  })

  it('hides every email action when the backend surface is gated off (prod state)', () => {
    // Without this guard the buttons POST to routes that do not exist — the
    // @ConditionalOnProperty controller is absent, so the call 404s.
    vi.stubEnv('NEXT_PUBLIC_EMAIL_MANAGEMENT_ENABLED', 'false')
    render(<ProfileSecurityPage />, { wrapper })
    // The address itself stays visible — read-only and useful.
    expect(screen.getByTestId('security-email-display')).toBeInTheDocument()
    expect(screen.queryByTestId('security-change-email-trigger')).toBeNull()
    expect(screen.queryByTestId('security-add-email')).toBeNull()
  })

  it('renders nothing while auth is not ready (prevents flicker)', () => {
    mocks.isReady = false
    const { container } = render(<ProfileSecurityPage />, { wrapper })
    expect(container.firstChild).toBeNull()
  })

  it('rejects new email same as current', async () => {
    const user = userEvent.setup()
    render(<ProfileSecurityPage />, { wrapper })
    await user.click(screen.getByTestId('security-change-email-trigger'))
    await user.type(screen.getByTestId('security-new-email-input'), 'old@example.com')
    await user.click(screen.getByTestId('security-change-submit'))
    expect(screen.getByText('Новый email совпадает с текущим')).toBeInTheDocument()
    expect(mocks.requestChange).not.toHaveBeenCalled()
  })

  it('change-flow happy path — requestChange → confirmChange → refreshUser', async () => {
    mocks.requestChange.mockResolvedValueOnce({ data: { success: true } })
    mocks.confirmChange.mockResolvedValueOnce({ data: { success: true } })
    mocks.whoami.mockResolvedValueOnce({ data: { data: { id: 'u1', email: 'new@example.com' } } })

    const user = userEvent.setup()
    render(<ProfileSecurityPage />, { wrapper })

    await user.click(screen.getByTestId('security-change-email-trigger'))
    await user.type(screen.getByTestId('security-new-email-input'), 'new@example.com')
    await user.click(screen.getByTestId('security-change-submit'))
    await waitFor(() => expect(screen.getByTestId('security-change-code-input')).toBeInTheDocument())
    // Boolean-gate: TURNSTILE_ENABLED=false in tests → token forwards as null,
    // turnstileHeaders omits the X-Turnstile-Token header on the wire.
    expect(mocks.requestChange).toHaveBeenCalledWith('new@example.com', null)

    await user.type(screen.getByTestId('security-change-code-input'), '123456')
    await user.click(screen.getByTestId('security-change-confirm'))

    // Hook uses positional emailApi.confirmChange(newEmail, code) — match positional shape.
    await waitFor(() => expect(mocks.confirmChange).toHaveBeenCalledWith('new@example.com', '123456'))
    await waitFor(() => expect(mocks.whoami).toHaveBeenCalled())
    await waitFor(() => expect(mocks.setUser).toHaveBeenCalledWith({ id: 'u1', email: 'new@example.com' }))
  })

  it('cooldown error from backend renders inline next to the email field', async () => {
    const error = new axios.AxiosError(
      'Cooldown',
      undefined, undefined, undefined,
      {
        status: 409,
        data: {
          success: false,
          error: 'Слишком частая смена email — повторите после 2026-05-16T12:00:00Z',
          errorCode: 'EMAIL_CHANGE_COOLDOWN',
        },
      } as unknown as never,
    )
    mocks.requestChange.mockRejectedValueOnce(error)

    const user = userEvent.setup()
    render(<ProfileSecurityPage />, { wrapper })
    await user.click(screen.getByTestId('security-change-email-trigger'))
    await user.type(screen.getByTestId('security-new-email-input'), 'new@example.com')
    await user.click(screen.getByTestId('security-change-submit'))

    await waitFor(() => expect(screen.getByText(/Слишком частая смена email/)).toBeInTheDocument())
  })
})
