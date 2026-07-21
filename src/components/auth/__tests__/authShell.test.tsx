/**
 * Tests for auth shell components.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useAuthFlow', () => ({
  useAuthFlow: () => ({
    step: 'identifier', mode: 'phone', identifier: '', loading: false,
    nameValue: '', telegramLoading: false, turnstileToken: null, canSubmitOtp: true,
    phone: null, phoneReady: false,
    emailForm: { register: vi.fn(), handleSubmit: vi.fn() },
    otpForm: { register: vi.fn(), handleSubmit: vi.fn(), watch: vi.fn() },
    switchMode: vi.fn(), submitPhone: vi.fn(), submitEmail: vi.fn(), submitOtp: vi.fn(),
    submitTelegramOtp: vi.fn(), submitName: vi.fn(), startTelegramLogin: vi.fn(),
    handleOtpBack: vi.fn(), setPhone: vi.fn(), setPhoneReady: vi.fn(),
    setNameValue: vi.fn(), setTurnstileToken: vi.fn(), reset: vi.fn(),
  }),
}))

vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => 'client' }))
// Mutable so the "not offered inside the Mini App" guard can be exercised.
const mockIsTMA = vi.fn(() => false)
vi.mock('@/hooks/useTelegramApp', () => ({ useTMA: () => ({ isTMA: mockIsTMA() }) }))
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => true }))

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'sheet' }, children),
  SheetContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  SheetTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h2', null, children),
}))

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'dialog' }, children),
  DialogContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  DialogTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h2', null, children),
}))

// Capture the props AuthSheet passes to AuthIdentifierStep so we can assert
// the `telegram.available` wiring (the real button lives inside the step and
// renders only when available === true).
let lastIdentifierProps: { telegram?: { available?: boolean } } = {}
vi.mock('@/components/auth/steps', () => ({
  AuthIdentifierStep: (props: { telegram?: { available?: boolean } }) => {
    lastIdentifierProps = props
    return React.createElement('div', { 'data-testid': 'identifier-step' }, 'Identifier')
  },
  // One OTP step for every channel now (email/phone/telegram) — the former
  // AuthTelegramOtpStep was folded into AuthOtpStep 2026-07-21.
  AuthOtpStep: () => React.createElement('div', null, 'OTP'),
  AuthNameStep: () => React.createElement('div', null, 'Name'),
}))

const mockIsTelegramAuthEnabled = vi.fn(() => false)
vi.mock('@/lib/features', async () => {
  const actual = await vi.importActual<typeof import('@/lib/features')>('@/lib/features')
  return { ...actual, isTelegramAuthEnabled: () => mockIsTelegramAuthEnabled() }
})

import { AuthSheet } from '../AuthSheet'
import { AuthSheetHost } from '../AuthSheetHost'

describe('AuthSheet', () => {
  it('renders identifier step when open', () => {
    render(<AuthSheet open={true} onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    expect(screen.getByTestId('identifier-step')).toBeInTheDocument()
  })

  it('passes open=false to container without crash', () => {
    const { container } = render(<AuthSheet open={false} onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    expect(container).toBeTruthy()
  })

  it('Telegram login unavailable when isTelegramAuthEnabled() is off', () => {
    mockIsTelegramAuthEnabled.mockReturnValue(false)
    render(<AuthSheet open={true} onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
    expect(lastIdentifierProps.telegram?.available).toBe(false)
  })

  it('Telegram login available when isTelegramAuthEnabled() is on (and not in TMA)', () => {
    mockIsTelegramAuthEnabled.mockReturnValue(true)
    try {
      render(<AuthSheet open={true} onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
      expect(lastIdentifierProps.telegram?.available).toBe(true)
    } finally {
      mockIsTelegramAuthEnabled.mockReturnValue(false)
    }
  })

  it('never offers Telegram login inside the Telegram Mini App (auto-auth already applies)', () => {
    mockIsTelegramAuthEnabled.mockReturnValue(true)
    mockIsTMA.mockReturnValue(true)
    try {
      render(<AuthSheet open={true} onOpenChange={vi.fn()} registrationContext="CLIENT" onComplete={null} />)
      expect(lastIdentifierProps.telegram?.available).toBe(false)
    } finally {
      mockIsTelegramAuthEnabled.mockReturnValue(false)
      mockIsTMA.mockReturnValue(false)
    }
  })
})

describe('AuthSheetHost', () => {
  it('renders without crash', () => {
    const { container } = render(<AuthSheetHost />)
    expect(container).toBeTruthy()
  })
})
