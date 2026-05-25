import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PushNotificationPrompt } from '../PushNotificationPrompt'

const mockSubscribePush = vi.fn()
const mockUnsubscribePush = vi.fn()

// V67 / PR-1: dismissal moved from device-scoped localStorage to per-account
// `users.ui_state.pushPromptDismissedAt`. Tests drive uiState via the
// auth-store mock and assert on PATCH side-effects.

type MockUser = { id: string; uiState?: Record<string, unknown> } | null
const mockAuth = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { id: 'u1', uiState: {} } as MockUser,
  setUser: vi.fn((u: NonNullable<MockUser>) => {
    mockAuth.user = u
  }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (s: typeof mockAuth) => unknown) => selector(mockAuth),
    {
      getState: () => mockAuth,
      setState: (patch: Partial<typeof mockAuth>) => Object.assign(mockAuth, patch),
    },
  ),
}))

const patchSpy = vi.fn(async (_url: string, body: Record<string, unknown>) => ({
  data: {
    data: { ...mockAuth.user, uiState: { ...mockAuth.user?.uiState, ...body } },
  },
}))

vi.mock('@/lib/api/helpers', () => ({
  api: { patch: (url: string, body: Record<string, unknown>) => patchSpy(url, body) },
}))

vi.mock('@/hooks/usePushSubscription', () => ({
  usePushSubscription: vi.fn(() => ({
    permission: 'default' as NotificationPermission,
    isSubscribed: false,
    isLoading: false,
    isSupported: true,
    subscribePush: mockSubscribePush,
    unsubscribePush: mockUnsubscribePush,
  })),
}))

import { usePushSubscription } from '@/hooks/usePushSubscription'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mockAuth.isAuthenticated = true
  mockAuth.user = { id: 'u1', uiState: {} }
  vi.mocked(usePushSubscription).mockReturnValue({
    permission: 'default' as NotificationPermission,
    isSubscribed: false,
    isLoading: false,
    isSupported: true,
    subscribePush: mockSubscribePush,
    unsubscribePush: mockUnsubscribePush,
  })
})

describe('PushNotificationPrompt', () => {
  it('shows when permission=default and not subscribed', () => {
    render(<PushNotificationPrompt />, { wrapper })
    expect(screen.getByText('Получайте уведомления о записях')).toBeInTheDocument()
    expect(screen.getByText('Включить')).toBeInTheDocument()
  })

  it('hidden when permission=denied', () => {
    vi.mocked(usePushSubscription).mockReturnValue({
      permission: 'denied',
      isSubscribed: false,
      isLoading: false,
      isSupported: true,
      subscribePush: mockSubscribePush,
      unsubscribePush: mockUnsubscribePush,
    })

    const { container } = render(<PushNotificationPrompt />, { wrapper })
    expect(container.innerHTML).toBe('')
  })

  it('hidden when already subscribed', () => {
    vi.mocked(usePushSubscription).mockReturnValue({
      permission: 'granted',
      isSubscribed: true,
      isLoading: false,
      isSupported: true,
      subscribePush: mockSubscribePush,
      unsubscribePush: mockUnsubscribePush,
    })

    const { container } = render(<PushNotificationPrompt />, { wrapper })
    expect(container.innerHTML).toBe('')
  })

  it('hidden when not supported', () => {
    vi.mocked(usePushSubscription).mockReturnValue({
      permission: 'unsupported' as NotificationPermission,
      isSubscribed: false,
      isLoading: false,
      isSupported: false,
      subscribePush: mockSubscribePush,
      unsubscribePush: mockUnsubscribePush,
    })

    const { container } = render(<PushNotificationPrompt />, { wrapper })
    expect(container.innerHTML).toBe('')
  })

  it('dismiss PATCHes /app/me/ui-state with pushPromptDismissedAt', async () => {
    render(<PushNotificationPrompt />, { wrapper })
    fireEvent.click(screen.getByText('Не сейчас'))
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith(
        '/app/me/ui-state',
        expect.objectContaining({ pushPromptDismissedAt: expect.any(String) }),
      )
    })
  })

  it('hidden when recently dismissed via uiState', () => {
    mockAuth.user = {
      id: 'u1',
      uiState: { pushPromptDismissedAt: new Date().toISOString() },
    }
    const { container } = render(<PushNotificationPrompt />, { wrapper })
    expect(container.innerHTML).toBe('')
  })

  it('calls subscribePush when clicking Включить', () => {
    render(<PushNotificationPrompt />, { wrapper })
    fireEvent.click(screen.getByText('Включить'))
    expect(mockSubscribePush).toHaveBeenCalledTimes(1)
  })
})
