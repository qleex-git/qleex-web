import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HeroSection } from '../HeroSection'

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({
    selectedCity: { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
    setCity: vi.fn(),
  }),
  FALLBACK_CITIES: [
    { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
  ],
}))

vi.mock('@/hooks/useCities', () => ({
  useCities: () => ({
    data: [{ id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true }],
  }),
}))

// Telegram bot CTA wires connectTelegram + step-up. The hooks require a
// QueryClient + step-up store in production; mock as vi.fn so each test
// can override the return value (see "Telegram CTA fires step-up" test).
const mockUseConnectTelegramIdentity = vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false }))
const mockUseStepUp = vi.fn(() => ({
  modalOpen: false,
  setModalOpen: vi.fn(),
  runWithStepUp: vi.fn(),
  handlePassed: vi.fn(),
}))
vi.mock('@/hooks/useIdentityManagement', () => ({
  useConnectTelegramIdentity: () => mockUseConnectTelegramIdentity(),
  // Default: no TG identity → CTA falls through to the connect flow.
  // Tests that need an already-linked path can override per-test.
  useIdentities: () => ({ data: { identities: [] } }),
}))
vi.mock('@/hooks/useStepUp', () => ({
  useStepUp: () => mockUseStepUp(),
}))
vi.mock('@/components/auth/StepUpModal', () => ({
  StepUpModal: () => null,
}))

// Iter-6 review HIGH-1 — popup-redirect.ts uses real window.open which
// jsdom returns `undefined` for (not `null`). Without this mock the
// production `if (popup === null)` guard would be bypassed in tests and
// the popup-blocked path would have zero coverage. Module-level mock so
// the test exercises the helper contract instead of the jsdom quirk.
const mockPreOpenPopup = vi.fn(() => ({
  closed: false,
  document: { write: vi.fn() },
  location: { replace: vi.fn() },
}) as unknown as Window)
const mockClosePopup = vi.fn()
const mockRedirectPopup = vi.fn()
vi.mock('@/lib/popup-redirect', () => ({
  preOpenPopup: () => mockPreOpenPopup(),
  redirectPopup: (popup: Window | null, url: string) => mockRedirectPopup(popup, url),
  closePopup: (popup: Window | null) => mockClosePopup(popup),
}))

vi.mock('@/lib/features', async () => {
  const actual = await vi.importActual<typeof import('@/lib/features')>('@/lib/features')
  return { ...actual, isIdentityManagementEnabled: () => true }
})

vi.mock('@/components/shared/GradientText', () => ({
  GradientText: ({ children }: { children: React.ReactNode }) => <span data-testid="gradient-text">{children}</span>,
}))

vi.mock('@/components/shared/CitySheet', () => ({
  CityPicker: ({ children }: { children: React.ReactNode }) => <div data-testid="city-picker">{children}</div>,
}))

vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

const noopFadeIn = () => ({})

function renderHero(overrides: Partial<React.ComponentProps<typeof HeroSection>> = {}) {
  const defaults = {
    isAuthenticated: false,
    searchService: '',
    searchCity: '',
    onSearchServiceChange: vi.fn(),
    onSearchCityChange: vi.fn(),
    onSearch: vi.fn(),
    fadeIn: noopFadeIn,
  }
  return render(<HeroSection {...defaults} {...overrides} />)
}

describe('HeroSection', () => {
  it('renders without crash', () => {
    renderHero()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('renders headline and CTA link', () => {
    renderHero()
    expect(screen.getByText('Найти мастера')).toBeInTheDocument()
    expect(screen.getByText('Найти мастера').closest('a')).toHaveAttribute('href', '/masters')
  })

  it('renders search button and calls onSearch when clicked', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    renderHero({ onSearch })

    const searchBtn = screen.getByRole('button', { name: 'Поиск' })
    expect(searchBtn).toBeInTheDocument()
    await user.click(searchBtn)
    expect(onSearch).toHaveBeenCalledTimes(1)
  })

  it('shows Telegram CTA when authenticated', () => {
    renderHero({ isAuthenticated: true })
    expect(screen.getByText('Открыть Telegram-бот')).toBeInTheDocument()
  })

  it('hides Telegram CTA when not authenticated', () => {
    renderHero({ isAuthenticated: false })
    expect(screen.queryByText('Открыть Telegram-бот')).not.toBeInTheDocument()
  })

  it('Telegram CTA fires step-up → connectTelegram flow (not a plain bot link)', async () => {
    // Magic-link regression sentinel — pre-fix the CTA was a plain
    // <a href="https://t.me/QleexBot">, which opened the bot without a
    // `?start=link_<token>` payload. The bot's handleStart then fell
    // through to the generic welcome path — no chat-id bind, "magic link
    // didn't work" from the user's POV.
    //
    // Post-fix: clicking the CTA must trigger stepUp.runWithStepUp; the
    // wrapped callback then calls connectTelegram.mutateAsync, which
    // returns an intent.deepLink containing the proper `?start=link_<token>`
    // payload. This test asserts the step-up runner is invoked — the
    // mutateAsync + window.open downstream are exercised by the
    // ConnectedAccountsSection test that already covers the same hooks.
    const runWithStepUp = vi.fn()
    // Sticks for all useStepUp() calls during this render (React may invoke
    // it multiple times under StrictMode); reset after to avoid cross-test
    // bleed.
    mockUseStepUp.mockReturnValue({
      modalOpen: false,
      setModalOpen: vi.fn(),
      runWithStepUp,
      handlePassed: vi.fn(),
    })
    mockPreOpenPopup.mockClear()
    mockRedirectPopup.mockClear()

    try {
      renderHero({ isAuthenticated: true })

      const user = userEvent.setup({ delay: null })
      const ctaButton = screen.getByTestId('hero-open-telegram-bot')
      await user.click(ctaButton)

      // The CTA must pre-open a popup SYNCHRONOUSLY (in the click stack)
      // BEFORE handing control to runWithStepUp. Without this the post-
      // fetch window.open at the end of the step-up flow is popup-
      // blocked. Iter-6 review HIGH-1 sentinel.
      expect(mockPreOpenPopup).toHaveBeenCalledTimes(1)
      expect(runWithStepUp).toHaveBeenCalledTimes(1)
      // Second arg must be an options bag with onCancel — closes the
      // pre-opened popup if the user dismisses the step-up modal.
      const optionsArg = runWithStepUp.mock.calls[0]![1]
      expect(typeof optionsArg?.onCancel).toBe('function')
    } finally {
      // Restore default mock for any later tests (mockImplementation alone
      // replaces both implementation + call history; no separate reset needed).
      mockUseStepUp.mockImplementation(() => ({
        modalOpen: false,
        setModalOpen: vi.fn(),
        runWithStepUp: vi.fn(),
        handlePassed: vi.fn(),
      }))
    }
  })
})
