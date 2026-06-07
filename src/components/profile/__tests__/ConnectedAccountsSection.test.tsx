import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Hook + dialog mocks — the test scope is the click handler wiring, not
// the rendered StepUpModal / SDK button internals.
const mockUseIdentities = vi.fn(() => ({ isLoading: false, data: { identities: [] }, refetch: vi.fn() }))
const mockUseRequestConnectNonce = vi.fn(() => ({ mutateAsync: vi.fn() }))
const mockUseConnectGoogleIdentity = vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false }))
const mockUseConnectAppleIdentity = vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false }))
const mockUseConnectTelegramIdentity = vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false }))
const mockUseDisconnectIdentity = vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false }))
const mockUseStepUp = vi.fn(() => ({
  modalOpen: false,
  setModalOpen: vi.fn(),
  runWithStepUp: vi.fn(),
  handlePassed: vi.fn(),
}))

vi.mock('@/hooks/useIdentityManagement', () => ({
  useIdentities: () => mockUseIdentities(),
  useRequestConnectNonce: () => mockUseRequestConnectNonce(),
  useConnectGoogleIdentity: () => mockUseConnectGoogleIdentity(),
  useConnectAppleIdentity: () => mockUseConnectAppleIdentity(),
  useConnectTelegramIdentity: () => mockUseConnectTelegramIdentity(),
  useDisconnectIdentity: () => mockUseDisconnectIdentity(),
}))

vi.mock('@/hooks/useStepUp', () => ({
  useStepUp: () => mockUseStepUp(),
}))

vi.mock('@/components/auth/StepUpModal', () => ({
  StepUpModal: () => null,
}))
vi.mock('@/components/auth/GoogleSignInButton', () => ({
  GoogleSignInButton: () => null,
}))
vi.mock('@/components/auth/AppleSignInButton', () => ({
  AppleSignInButton: () => null,
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
const mockIsTelegramAuthEnabled = vi.fn(() => true)
vi.mock('@/lib/features', async () => {
  const actual = await vi.importActual<typeof import('@/lib/features')>('@/lib/features')
  return {
    ...actual,
    // Hidden Google/Apple rows — only Telegram visible per the 2026-05-27
    // product decision (memory/identity-management-fe-hidden.md).
    isOAuthIdentityConnectEnabled: () => false,
    // Telegram row gated by its own top-level flag; default ON for these
    // tests, flipped OFF in the "section hidden" case below.
    isTelegramAuthEnabled: () => mockIsTelegramAuthEnabled(),
  }
})

import { ConnectedAccountsSection } from '../ConnectedAccountsSection'

beforeEach(() => {
  vi.clearAllMocks()
  // Restore default implementations after clearAllMocks.
  mockUseIdentities.mockImplementation(() => ({ isLoading: false, data: { identities: [] }, refetch: vi.fn() }))
  mockUseConnectTelegramIdentity.mockImplementation(() => ({ mutateAsync: vi.fn(), isPending: false }))
  mockIsTelegramAuthEnabled.mockReturnValue(true)
  mockUseStepUp.mockImplementation(() => ({
    modalOpen: false,
    setModalOpen: vi.fn(),
    runWithStepUp: vi.fn(),
    handlePassed: vi.fn(),
  }))
})

describe('ConnectedAccountsSection', () => {
  it('renders shimmer placeholder while identities load', () => {
    mockUseIdentities.mockReturnValue({ isLoading: true } as never)
    render(<ConnectedAccountsSection />)
    expect(screen.getByTestId('connected-accounts-section')).toBeInTheDocument()
  })

  it('shows Telegram row with "Подключить" CTA when no identities exist', () => {
    render(<ConnectedAccountsSection />)
    expect(screen.getByTestId('identity-row-telegram')).toBeInTheDocument()
    expect(screen.getByTestId('identity-connect-telegram')).toBeInTheDocument()
  })

  it('shows "Отключить" + masked subject when Telegram identity already connected', () => {
    mockUseIdentities.mockReturnValue({
      isLoading: false,
      data: {
        identities: [{
          provider: 'TELEGRAM',
          maskedSubject: '@al***ce',
          canDisconnect: true,
          cannotDisconnectReason: null,
        }],
      },
      refetch: vi.fn(),
    } as never)

    render(<ConnectedAccountsSection />)
    expect(screen.getByTestId('identity-disconnect-telegram')).toBeInTheDocument()
    expect(screen.getByText('@al***ce')).toBeInTheDocument()
  })

  it('clicking "Подключить Telegram" routes through step-up runner (magic-link sentinel)', async () => {
    // Iter-7 review HIGH-2 regression sentinel — the magic-link connect
    // flow must call stepUp.runWithStepUp with a function callback. The
    // callback (when later invoked by the OTP modal's "Подтвердить" click)
    // calls connectTelegram.mutateAsync to mint a TelegramLinkToken and
    // navigates same-tab to intent.deepLink. Pre-fix the CTA could have
    // been wired to a plain navigation (no token); pre-cc394fc it could
    // have been wired to a popup (popup-blocker UX). Both regressions
    // would surface as the runWithStepUp call disappearing or its
    // argument shape changing.
    const runWithStepUp = vi.fn()
    mockUseStepUp.mockReturnValue({
      modalOpen: false,
      setModalOpen: vi.fn(),
      runWithStepUp,
      handlePassed: vi.fn(),
    })

    render(<ConnectedAccountsSection />)
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('identity-connect-telegram'))

    await waitFor(() => {
      expect(runWithStepUp).toHaveBeenCalledTimes(1)
    })
    // First arg is the post-step-up callback (the connectTelegram +
    // location.href closure). Its function identity is the wiring proof.
    expect(typeof runWithStepUp.mock.calls[0]![0]).toBe('function')
  })

  it('connect Telegram button disabled while connectTelegram mutation is in-flight', () => {
    mockUseConnectTelegramIdentity.mockReturnValue({ mutateAsync: vi.fn(), isPending: true } as never)
    render(<ConnectedAccountsSection />)
    const btn = screen.getByTestId('identity-connect-telegram')
    expect(btn).toBeDisabled()
  })

  it('renders nothing when no providers are enabled (Telegram + OAuth both off)', () => {
    // OAuth is mocked off; flip Telegram off too → zero visible providers →
    // the whole section collapses to null (no empty card).
    mockIsTelegramAuthEnabled.mockReturnValue(false)
    const { container } = render(<ConnectedAccountsSection />)
    expect(screen.queryByTestId('connected-accounts-section')).not.toBeInTheDocument()
    expect(container).toBeEmptyDOMElement()
  })
})
