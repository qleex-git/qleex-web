/**
 * Tests for full-page auth step components (app/auth/steps/).
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { useForm } from 'react-hook-form'

vi.mock('@/components/auth/PhoneInput', () => ({
  PhoneInput: ({ onPhoneChange }: { onPhoneChange: (p: string) => void }) =>
    React.createElement('input', { 'data-testid': 'phone-input', onChange: (e: React.ChangeEvent<HTMLInputElement>) => onPhoneChange(e.target.value) }),
}))

vi.mock('@/components/auth/TurnstileWidget', () => ({
  TurnstileWidget: () => React.createElement('div', { 'data-testid': 'turnstile' }),
}))

import { AuthOtpStep, AuthTelegramOtpStep, AuthNameStep } from '..'

// Helper: wrap OtpStep with a form provider
function OtpStepWrapper({ onSubmit, onBack }: { onSubmit: (d: { code: string }) => void; onBack: () => void }) {
  const form = useForm({ defaultValues: { code: '' } })
  return React.createElement(AuthOtpStep, { identifier: '+79991234567', otpForm: form, loading: false, onSubmit, onBack })
}

function TelegramOtpWrapper({ onSubmit, onBack }: { onSubmit: (d: { code: string }) => void; onBack: () => void }) {
  const form = useForm({ defaultValues: { code: '' } })
  return React.createElement(AuthTelegramOtpStep, { otpForm: form, loading: false, onSubmit, onBack })
}

describe('AuthOtpStep (app)', () => {
  it('renders OTP input with identifier', () => {
    render(<OtpStepWrapper onSubmit={vi.fn()} onBack={vi.fn()} />)
    expect(screen.getByText(/79991234567/)).toBeInTheDocument()
  })

  it('renders back button', () => {
    render(<OtpStepWrapper onSubmit={vi.fn()} onBack={vi.fn()} />)
    const backBtn = screen.getAllByRole('button').find(b => b.getAttribute('aria-label')?.match(/назад|back/i) || b.textContent?.match(/назад|back/i))
    expect(backBtn).toBeDefined()
  })
})

describe('AuthTelegramOtpStep (app)', () => {
  it('renders Telegram OTP title', () => {
    render(<TelegramOtpWrapper onSubmit={vi.fn()} onBack={vi.fn()} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/Telegram|код|бот/i)
  })
})

describe('AuthNameStep (app)', () => {
  const initialDemo = { gender: 'NOT_SPECIFIED' as const, birthDate: null, birthDateValid: true }

  it('renders name input', () => {
    render(<AuthNameStep name="" loading={false} demographics={initialDemo} onNameChange={vi.fn()} onDemographicsChange={vi.fn()} onSubmit={vi.fn()} />)
    const input = screen.getByRole('textbox')
    expect(input).toBeInTheDocument()
  })

  it('calls onNameChange on input', () => {
    const onChange = vi.fn()
    render(<AuthNameStep name="" loading={false} demographics={initialDemo} onNameChange={onChange} onDemographicsChange={vi.fn()} onSubmit={vi.fn()} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Анна' } })
    expect(onChange).toHaveBeenCalledWith('Анна')
  })

  it('shows submit button', () => {
    render(<AuthNameStep name="Анна" loading={false} demographics={initialDemo} onNameChange={vi.fn()} onDemographicsChange={vi.fn()} onSubmit={vi.fn()} />)
    const btn = screen.getAllByRole('button').find(b => /продол|далее|готово|сохран/i.test(b.textContent ?? ''))
    expect(btn).toBeDefined()
  })

  it('disables button when loading', () => {
    render(<AuthNameStep name="Анна" loading={true} demographics={initialDemo} onNameChange={vi.fn()} onDemographicsChange={vi.fn()} onSubmit={vi.fn()} />)
    const btn = screen.getAllByRole('button').find(b => /продол|далее|готово|сохран/i.test(b.textContent ?? ''))
    expect(btn).toBeDisabled()
  })
})
