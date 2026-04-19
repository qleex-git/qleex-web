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
vi.mock('@/hooks/useTelegramApp', () => ({ useTMA: () => ({ isTMA: false }) }))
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

vi.mock('@/components/auth/steps', () => ({
  AuthIdentifierStep: () => React.createElement('div', { 'data-testid': 'identifier-step' }, 'Identifier'),
  AuthOtpStep: () => React.createElement('div', null, 'OTP'),
  AuthTelegramOtpStep: () => React.createElement('div', null, 'Telegram'),
  AuthNameStep: () => React.createElement('div', null, 'Name'),
}))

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
})

describe('AuthSheetHost', () => {
  it('renders without crash', () => {
    const { container } = render(<AuthSheetHost />)
    expect(container).toBeTruthy()
  })
})
