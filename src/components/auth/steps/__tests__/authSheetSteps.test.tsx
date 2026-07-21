/**
 * Tests for auth sheet step components (components/auth/steps/).
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { useForm } from 'react-hook-form'

vi.mock('@/components/auth/PhoneInput', () => ({
  PhoneInput: () => React.createElement('input', { 'data-testid': 'phone-input' }),
}))

vi.mock('@/components/auth/CaptchaWidget', () => ({
  CaptchaWidget: () => React.createElement('div', { 'data-testid': 'turnstile' }),
}))

vi.mock('@/components/shared/GradientText', () => ({
  GradientText: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
}))

// AuthOtpStep is now the single OTP step for every channel; the telegram
// variant is the same component with `channel={{ kind: 'telegram' }}`.
// Channel-level behaviour is covered in AuthOtpStep.unified.test.tsx — these
// two cases are kept as-is so the original assertions keep running.
import { AuthOtpStep, AuthNameStep } from '..'

const noopResend = () => Promise.resolve()

function OtpWrapper({ onSubmit, onBack }: { onSubmit: (d: { code: string }) => void; onBack: () => void }) {
  const form = useForm({ defaultValues: { code: '' } })
  return React.createElement(AuthOtpStep, { channel: { kind: 'email' as const, identifier: 'test@mail.ru' }, otpForm: form, loading: false, onSubmit, onBack, onResend: noopResend })
}

function TelegramWrapper({ onSubmit, onBack }: { onSubmit: (d: { code: string }) => void; onBack: () => void }) {
  const form = useForm({ defaultValues: { code: '' } })
  return React.createElement(AuthOtpStep, { channel: { kind: 'telegram' as const }, otpForm: form, loading: false, onSubmit, onBack, onResend: noopResend })
}

describe('AuthOtpStep (sheet)', () => {
  it('renders identifier in OTP screen', () => {
    render(<OtpWrapper onSubmit={vi.fn()} onBack={vi.fn()} />)
    expect(screen.getByText(/test@mail.ru/)).toBeInTheDocument()
  })

  it('has back button', () => {
    render(<OtpWrapper onSubmit={vi.fn()} onBack={vi.fn()} />)
    const btns = screen.getAllByRole('button')
    expect(btns.length).toBeGreaterThanOrEqual(1)
  })
})

describe('AuthOtpStep — telegram channel (sheet)', () => {
  it('renders Telegram OTP content', () => {
    render(<TelegramWrapper onSubmit={vi.fn()} onBack={vi.fn()} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/Telegram|код|бот/i)
  })
})

describe('AuthNameStep (sheet)', () => {
  const initialDemo = { gender: 'NOT_SPECIFIED' as const, birthDate: null, birthDateValid: true }

  it('renders name input with submit button', () => {
    render(<AuthNameStep name="" loading={false} demographics={initialDemo} onNameChange={vi.fn()} onDemographicsChange={vi.fn()} onSubmit={vi.fn()} />)
    expect(screen.getByRole('textbox')).toBeInTheDocument()
  })

  it('calls onNameChange on input', () => {
    const onChange = vi.fn()
    render(<AuthNameStep name="" loading={false} demographics={initialDemo} onNameChange={onChange} onDemographicsChange={vi.fn()} onSubmit={vi.fn()} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Борис' } })
    expect(onChange).toHaveBeenCalledWith('Борис')
  })
})
