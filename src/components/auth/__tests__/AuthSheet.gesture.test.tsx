/**
 * M7 — the auth sheet gains swipe-to-dismiss. That adds a NEW way to close a
 * sheet that sits in the middle of the late-auth funnel (open over a booking,
 * resume the interrupted action afterwards). The resume is protected by a
 * generation guard (`authGenRef` in useBookingFlow / SalonBookingSheet /
 * useWaitlistLateAuth) that is armed by the sheet's `open` flipping to false.
 *
 * So the safety property is not "the gesture is nice", it is: **the gesture
 * must reach the very same `onOpenChange` the close button reaches**, with no
 * private close path of its own. If a drag ever closed the drawer without
 * driving `open` back to false through this prop, the generation would never
 * bump, a late-resolving OTP verify would fire its stale `onComplete`, and the
 * visitor would get a booking resurrected out of a funnel they abandoned.
 *
 * vaul routes drag-dismiss, overlay-click, Escape and `DrawerClose` through the
 * single `onOpenChange` of its root, so the property holds by construction —
 * these tests pin that construction so a future refactor cannot quietly grow a
 * second path (an `onClose`-only handler, a local `useState`, `dismissible`
 * juggling).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useAuthFlow', () => ({
  useAuthFlow: () => ({
    step: 'otp', mode: 'phone', identifier: '+79990000000', loading: false,
    nameValue: '', telegramLoading: false, turnstileToken: null, canSubmitOtp: true,
    phone: null, phoneReady: false, claimableStub: null, legalAcceptance: {},
    demographics: { birthDate: null },
    emailForm: { register: vi.fn(), handleSubmit: vi.fn() },
    otpForm: { register: vi.fn(), handleSubmit: vi.fn(), watch: vi.fn() },
    switchMode: vi.fn(), submitPhone: vi.fn(), submitEmail: vi.fn(), submitOtp: vi.fn(),
    submitTelegramOtp: vi.fn(), submitName: vi.fn(), startTelegramLogin: vi.fn(),
    submitConsent: vi.fn(), submitMagicLink: vi.fn(), resendOtp: vi.fn(),
    resendMagicLink: vi.fn(), goToMagicLink: vi.fn(), confirmClaim: vi.fn(),
    handleOtpBack: vi.fn(), handleConsentBack: vi.fn(), handleMagicLinkBack: vi.fn(),
    setPhone: vi.fn(), setPhoneReady: vi.fn(), setNameValue: vi.fn(),
    setLegalAcceptance: vi.fn(), setBirthDate: vi.fn(), setDemographics: vi.fn(),
    setTurnstileToken: vi.fn(), registerCaptchaExecute: vi.fn(), reset: vi.fn(),
  }),
}))
vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => 'client' }))
vi.mock('@/hooks/useTelegramApp', () => ({ useTMA: () => ({ isTMA: false }) }))
// Mobile — this is the bottom-sheet shell under test.
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }))
vi.mock('@/components/auth/steps', () => ({
  AuthIdentifierStep: () => React.createElement('div', null, 'Identifier'),
  AuthOtpStep: () => React.createElement('input', { 'aria-label': 'Код из СМС' }),
  AuthClaimStubStep: () => React.createElement('div', null, 'Claim'),
  AuthConsentStep: () => React.createElement('div', null, 'Consent'),
  AuthNameStep: () => React.createElement('div', null, 'Name'),
  AuthMagicLinkStep: () => React.createElement('div', null, 'Magic'),
  AuthMagicLinkSentStep: () => React.createElement('div', null, 'MagicSent'),
}))

// Record what the drawer ROOT is configured with. This is the whole point of
// the file: the configuration is the safety property.
type RootProps = {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  dismissible?: boolean
  autoFocus?: boolean
  onClose?: () => void
  nested?: boolean
}
let rootProps: RootProps = {}
vi.mock('@/components/ui/drawer', async () => {
  const actual = await vi.importActual<typeof import('@/components/ui/drawer')>(
    '@/components/ui/drawer',
  )
  return {
    ...actual,
    Drawer: (props: RootProps & { children?: React.ReactNode }) => {
      rootProps = props
      return React.createElement(actual.Drawer, props)
    },
  }
})

import { AuthSheet } from '../AuthSheet'

describe('AuthSheet — swipe-to-dismiss safety', () => {
  beforeEach(() => {
    rootProps = {}
  })

  it('renders the mobile shell as a vaul drawer (drag-dismissable), not a Radix sheet', () => {
    render(<AuthSheet open onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="sheet-content"]')).not.toBeInTheDocument()
  })

  it('routes the gesture through the SAME onOpenChange the close control uses', () => {
    const onOpenChange = vi.fn()
    render(<AuthSheet open onOpenChange={onOpenChange} registrationContext="CLIENT" onComplete={null} />)
    // Identity, not just "a function": a wrapper that forgot to forward, or a
    // local setState shim, would break the generation guard's only signal.
    expect(rootProps.onOpenChange).toBe(onOpenChange)
  })

  it('grows no private close path that bypasses onOpenChange', () => {
    render(<AuthSheet open onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    // vaul's `onClose` fires WITHOUT an open-state argument; using it to drive
    // funnel teardown would close the sheet while `open` stayed true.
    expect(rootProps.onClose).toBeUndefined()
    // `dismissible={false}` would disable the gesture entirely — and, worse,
    // Escape and overlay click with it.
    expect(rootProps.dismissible).not.toBe(false)
  })

  it('moves focus into the sheet on open', () => {
    render(<AuthSheet open onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    expect(rootProps.autoFocus).toBe(true)
    const content = document.querySelector('[data-slot="drawer-content"]')!
    expect(content.contains(document.activeElement)).toBe(true)
  })

  it('exempts the step body from dragging so a stray thumb cannot discard an OTP in progress', () => {
    render(<AuthSheet open onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    const body = screen.getByTestId('bottom-sheet-body')
    expect(body).toHaveAttribute('data-vaul-no-drag')
  })
})
