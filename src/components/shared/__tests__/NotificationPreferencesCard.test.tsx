import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NotificationPreferencesCard } from '../NotificationPreferencesCard'
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from '@/hooks/useNotificationPreferences'
import type { NotificationPreferences } from '@/types/api'

const mockUpdatePrefs = vi.fn()
const mockSubscribePush = vi.fn()

const defaultPrefs: NotificationPreferences = {
  telegram: { enabled: true, available: true, editable: false, contactMasked: null },
  email: { enabled: true, available: true, editable: true, contactMasked: 'u***@example.com' },
  sms: { enabled: false, available: true, editable: true, contactMasked: '+7***4567' },
  push: { enabled: false, available: false, editable: false, contactMasked: null },
  rebookReminders: true,
  quietHours: null,
  categories: {
    REBOOK_REMINDERS: true,
    DAILY_SUMMARY: true,
    BIRTHDAY_MESSAGES: true,
    AFTERCARE_TIPS: true,
    ABANDONED_BOOKING: true,
    PROMO_CAMPAIGNS: true,
  },
}

vi.mock('@/hooks/useNotificationPreferences', () => ({
  useNotificationPreferences: vi.fn(),
  useUpdateNotificationPreferences: vi.fn(),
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

// Captured references — vi.mocked is type-safe; setting per-test via
// .mockReturnValue keeps the canonical vitest pattern (no async import()
// every beforeEach). Mock subset cast keeps the contract minimal: any
// future component access to e.g. isPending will fail at compile time
// rather than silently undefined.
const mockedUseNotificationPreferences = vi.mocked(useNotificationPreferences)
const mockedUseUpdateNotificationPreferences = vi.mocked(useUpdateNotificationPreferences)

type UseUpdateReturn = ReturnType<typeof useUpdateNotificationPreferences>

function buildUpdateMock(overrides?: Partial<UseUpdateReturn>): UseUpdateReturn {
  // Cast through Partial → UseUpdateReturn so missing required fields
  // surface at typing time as soon as a test exercises one (the cast
  // through `unknown` previously bypassed structural check).
  return { mutate: mockUpdatePrefs, ...overrides } as Partial<UseUpdateReturn> as UseUpdateReturn
}

beforeEach(() => {
  vi.clearAllMocks()
  mockedUseNotificationPreferences.mockReturnValue({
    data: defaultPrefs,
    isLoading: false,
  } as ReturnType<typeof useNotificationPreferences>)
  mockedUseUpdateNotificationPreferences.mockReturnValue(buildUpdateMock())
})

describe('NotificationPreferencesCard', () => {
  it('renders only Email by default — Telegram/Push gated, SMS removed', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    expect(screen.getByText('Email')).toBeInTheDocument()
    expect(screen.queryByText('Telegram')).not.toBeInTheDocument()
    expect(screen.queryByText('Push')).not.toBeInTheDocument()
    expect(screen.queryByText('SMS')).not.toBeInTheDocument()
  })

  it('shows Telegram + Push when their flags are on; SMS never appears', () => {
    process.env.NEXT_PUBLIC_TELEGRAM_NOTIFICATIONS_ENABLED = 'true'
    process.env.NEXT_PUBLIC_PUSH_ENABLED = 'true'
    try {
      render(<NotificationPreferencesCard />, { wrapper: Wrapper })
      expect(screen.getByText('Telegram')).toBeInTheDocument()
      expect(screen.getByText('Push')).toBeInTheDocument()
      expect(screen.queryByText('SMS')).not.toBeInTheDocument()
    } finally {
      delete process.env.NEXT_PUBLIC_TELEGRAM_NOTIFICATIONS_ENABLED
      delete process.env.NEXT_PUBLIC_PUSH_ENABLED
    }
  })

  it('shows masked email', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    expect(screen.getByText('u***@example.com')).toBeInTheDocument()
  })

  it('shows "Не включены" for push when not subscribed (push flag on)', () => {
    process.env.NEXT_PUBLIC_PUSH_ENABLED = 'true'
    try {
      render(<NotificationPreferencesCard />, { wrapper: Wrapper })
      expect(screen.getByText('Не включены')).toBeInTheDocument()
    } finally {
      delete process.env.NEXT_PUBLIC_PUSH_ENABLED
    }
  })

  it('renders loading skeletons when isLoading', () => {
    mockedUseNotificationPreferences.mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof useNotificationPreferences>)

    const { container } = render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    const skeletons = container.querySelectorAll('[class*="animate-pulse"], [data-slot="skeleton"]')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  // ── Stage 5: quiet-hours + 6 category toggles ─────────────────────

  it('renders quiet-hours toggle in OFF state by default', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    const section = screen.getByTestId('quiet-hours-section')
    const toggle = section.querySelector('button[role="switch"]')
    expect(toggle).not.toBeNull()
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    // Time pickers + disclosure are hidden when quiet-hours is off.
    expect(screen.queryByTestId('quiet-hours-start')).not.toBeInTheDocument()
    expect(screen.queryByTestId('quiet-hours-disclosure')).not.toBeInTheDocument()
  })

  it('Stage-5 review HIGH — toggle ON reveals form but does NOT silently persist', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    const section = screen.getByTestId('quiet-hours-section')
    const toggle = section.querySelector('button[role="switch"]')!
    fireEvent.click(toggle)
    // Form is now visible
    expect(screen.getByTestId('quiet-hours-start')).toBeInTheDocument()
    expect(screen.getByTestId('quiet-hours-disclosure')).toBeInTheDocument()
    // BUT nothing was persisted — mutation must NOT have fired with quietHours.
    const calls = mockUpdatePrefs.mock.calls.flat().filter((c) => c && typeof c === 'object')
    const sawQuietHoursPersist = calls.some((c) => 'quietHours' in c || 'clearQuietHours' in c)
    expect(sawQuietHoursPersist).toBe(false)
  })

  it('Save button persists the draft only when explicitly clicked', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    // Toggle ON to reveal form
    const section = screen.getByTestId('quiet-hours-section')
    fireEvent.click(section.querySelector('button[role="switch"]')!)
    // Click "Сохранить"
    fireEvent.click(screen.getByText('Сохранить тихие часы'))
    expect(mockUpdatePrefs).toHaveBeenCalledWith({
      quietHours: { start: '22:00', end: '08:00', timezone: expect.any(String) },
    })
  })

  it('renders time pickers + tz + disclosure when quietHours is set', () => {
    mockedUseNotificationPreferences.mockReturnValue({
      data: {
        ...defaultPrefs,
        quietHours: { start: '22:00', end: '08:00', timezone: 'Europe/Moscow' },
      },
      isLoading: false,
    } as ReturnType<typeof useNotificationPreferences>)

    render(<NotificationPreferencesCard />, { wrapper: Wrapper })

    expect(screen.getByTestId('quiet-hours-start')).toHaveValue('22:00')
    expect(screen.getByTestId('quiet-hours-end')).toHaveValue('08:00')
    expect(screen.getByTestId('quiet-hours-tz')).toHaveValue('Europe/Moscow')
    expect(screen.getByTestId('quiet-hours-disclosure')).toBeInTheDocument()
    // Disclosure mentions the non-suppressible floor copy.
    expect(screen.getByTestId('quiet-hours-disclosure')).toHaveTextContent(/коды подтверждения/i)
  })

  it('clearQuietHours mutation fires when toggle flips OFF', () => {
    mockedUseNotificationPreferences.mockReturnValue({
      data: {
        ...defaultPrefs,
        quietHours: { start: '22:00', end: '08:00', timezone: 'Europe/Moscow' },
      },
      isLoading: false,
    } as ReturnType<typeof useNotificationPreferences>)

    render(<NotificationPreferencesCard />, { wrapper: Wrapper })

    const section = screen.getByTestId('quiet-hours-section')
    const toggle = section.querySelector('button[role="switch"]')!
    fireEvent.click(toggle)
    expect(mockUpdatePrefs).toHaveBeenCalledWith({ clearQuietHours: true })
  })

  it('renders all 6 category toggles', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    expect(screen.getByText('Напоминания о повторной записи')).toBeInTheDocument()
    expect(screen.getByText('Ежедневная сводка')).toBeInTheDocument()
    expect(screen.getByText('Поздравления с днём рождения')).toBeInTheDocument()
    expect(screen.getByText('Советы после процедуры')).toBeInTheDocument()
    expect(screen.getByText('Незавершённые бронирования')).toBeInTheDocument()
    expect(screen.getByText('Промо-акции и спецпредложения')).toBeInTheDocument()
  })

  it('toggling a category sends partial categories map', () => {
    render(<NotificationPreferencesCard />, { wrapper: Wrapper })
    // PROMO_CAMPAIGNS is the last row — find via label proximity.
    const promoLabel = screen.getByText('Промо-акции и спецпредложения')
    const row = promoLabel.closest('div[class*="flex"]')!.parentElement!
    const toggle = row.querySelector('button[role="switch"]')!
    fireEvent.click(toggle)
    expect(mockUpdatePrefs).toHaveBeenCalledWith({ categories: { PROMO_CAMPAIGNS: false } })
  })
})
