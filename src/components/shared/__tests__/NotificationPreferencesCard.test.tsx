import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NotificationPreferencesCard } from '../NotificationPreferencesCard'
import type { NotificationPreferences } from '@/types/api'

const mockUpdatePrefs = vi.fn()
const mockSubscribePush = vi.fn()

const defaultPrefs: NotificationPreferences = {
  telegram: { enabled: true, available: true, editable: false, contactMasked: null },
  email: { enabled: true, available: true, editable: true, contactMasked: 'u***@example.com' },
  sms: { enabled: false, available: true, editable: true, contactMasked: '+7***4567' },
  push: { enabled: false, available: false, editable: false, contactMasked: null },
  rebookReminders: true,
}

vi.mock('@/hooks/useNotificationPreferences', () => ({
  useNotificationPreferences: vi.fn(() => ({
    data: defaultPrefs,
    isLoading: false,
  })),
  useUpdateNotificationPreferences: vi.fn(() => ({
    mutate: mockUpdatePrefs,
  })),
}))

vi.mock('@/hooks/usePushSubscription', () => ({
  usePushSubscription: vi.fn(() => ({
    permission: 'default' as NotificationPermission,
    isSubscribed: false,
    isLoading: false,
    isSupported: true,
    subscribePush: mockSubscribePush,
    unsubscribePush: vi.fn(),
  })),
}))

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('NotificationPreferencesCard', () => {
  it('renders 4 channel rows', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    expect(screen.getByText('Telegram')).toBeInTheDocument()
    expect(screen.getByText('Email')).toBeInTheDocument()
    expect(screen.getByText('SMS')).toBeInTheDocument()
    expect(screen.getByText('Push')).toBeInTheDocument()
  })

  it('shows masked contact info', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    expect(screen.getByText('u***@example.com')).toBeInTheDocument()
    expect(screen.getByText('+7***4567')).toBeInTheDocument()
  })

  it('shows "Не включены" for push when not subscribed', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    expect(screen.getByText('Не включены')).toBeInTheDocument()
  })

  it('renders loading skeletons when isLoading', async () => {
    const { useNotificationPreferences } = await import('@/hooks/useNotificationPreferences')
    vi.mocked(useNotificationPreferences).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof useNotificationPreferences>)

    const { container } = render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    const skeletons = container.querySelectorAll('[class*="animate-pulse"], [data-slot="skeleton"]')
    expect(skeletons.length).toBeGreaterThan(0)
  })
})
