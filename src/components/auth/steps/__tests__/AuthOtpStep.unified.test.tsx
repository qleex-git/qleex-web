/**
 * AuthOtpStep — ONE component for every OTP channel.
 *
 * The backend has always been a single code path (OtpCodeService.generate /
 * verify over one (identifier, OtpType) contract); the only structural
 * asymmetry is that Telegram's identifier is an opaque sessionToken, which is
 * a secret and must never be painted on screen. That asymmetry is expressed in
 * the prop type — a discriminated union — rather than in a second component.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import fs from 'node:fs'
import path from 'node:path'
import { useForm } from 'react-hook-form'
import { AuthOtpStep, type OtpChannel } from '../AuthOtpStep'

const noopResend = () => Promise.resolve()

function Wrapper({ channel, loading = false }: { channel: OtpChannel; loading?: boolean }) {
  const otpForm = useForm<{ code: string }>({ defaultValues: { code: '' } })
  return (
    <AuthOtpStep
      channel={channel}
      otpForm={otpForm}
      loading={loading}
      onSubmit={vi.fn()}
      onBack={vi.fn()}
      onResend={noopResend}
    />
  )
}

describe('AuthOtpStep — email / phone channels', () => {
  it.each([
    ['email' as const, 'test@mail.ru'],
    ['phone' as const, '+7 999 123-45-67'],
  ])('shows the %s identifier the code was sent to', (kind, identifier) => {
    render(<Wrapper channel={{ kind, identifier }} />)
    expect(screen.getByText(identifier)).toBeInTheDocument()
  })

  it('keeps the auth-otp-* testids and the one-time-code autofill hint', () => {
    render(<Wrapper channel={{ kind: 'email', identifier: 'test@mail.ru' }} />)
    const input = screen.getByTestId('auth-otp-input')
    expect(input).toHaveAttribute('autocomplete', 'one-time-code')
    expect(input).toHaveAttribute('inputmode', 'numeric')
    expect(input).toHaveAttribute('maxlength', '6')
    expect(screen.getByTestId('auth-submit-btn')).toBeInTheDocument()
  })

  it('offers the resend affordance', () => {
    render(<Wrapper channel={{ kind: 'email', identifier: 'test@mail.ru' }} />)
    expect(screen.getByText(/Отправить повторно через/)).toBeInTheDocument()
  })
})

describe('AuthOtpStep — telegram channel', () => {
  it('never paints a sessionToken (the channel carries no identifier at all)', () => {
    render(<Wrapper channel={{ kind: 'telegram' }} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/Telegram/i)
    // The union has no `identifier` member for telegram — nothing to leak.
    expect(text).not.toMatch(/sess_/)
  })

  it('uses the telegram-specific testids', () => {
    render(<Wrapper channel={{ kind: 'telegram' }} />)
    const input = screen.getByTestId('auth-telegram-otp-input')
    expect(input).toHaveAttribute('autocomplete', 'one-time-code')
    expect(screen.getByTestId('auth-telegram-submit-btn')).toBeInTheDocument()
  })

  it('keeps the auth-telegram-otp-error id wired to the input when the code is rejected', async () => {
    // FormError renders null while there is no message, so the id is only
    // observable once an error exists — which is also the only moment it
    // matters (aria-describedby must resolve to a real element).
    function Local() {
      const otpForm = useForm<{ code: string }>({ defaultValues: { code: '' } })
      React.useEffect(() => {
        otpForm.setError('code', { message: 'Неверный код' })
      }, [otpForm])
      return (
        <AuthOtpStep
          channel={{ kind: 'telegram' }}
          otpForm={otpForm}
          loading={false}
          onSubmit={vi.fn()}
          onBack={vi.fn()}
          onResend={noopResend}
        />
      )
    }
    render(<Local />)
    await screen.findByText('Неверный код')
    const errorEl = document.getElementById('auth-telegram-otp-error')
    expect(errorEl).not.toBeNull()
    expect(screen.getByTestId('auth-telegram-otp-input')).toHaveAttribute(
      'aria-describedby',
      'auth-telegram-otp-error',
    )
  })

  it('offers the resend affordance', () => {
    render(<Wrapper channel={{ kind: 'telegram' }} />)
    expect(screen.getByText(/Отправить повторно через/)).toBeInTheDocument()
  })
})

describe('AuthOtpStep — shared behaviour across channels', () => {
  it.each([
    [{ kind: 'email', identifier: 'a@b.ru' } as OtpChannel, 'auth-submit-btn'],
    [{ kind: 'telegram' } as OtpChannel, 'auth-telegram-submit-btn'],
  ])('disables submit while verifying', (channel, submitTestId) => {
    render(<Wrapper channel={channel} loading />)
    expect(screen.getByTestId(submitTestId)).toBeDisabled()
  })

  it.each([
    [{ kind: 'email', identifier: 'a@b.ru' } as OtpChannel],
    [{ kind: 'telegram' } as OtpChannel],
  ])('has a back button', (channel) => {
    render(<Wrapper channel={channel} />)
    expect(screen.getByRole('button', { name: 'Назад' })).toBeInTheDocument()
  })

  it('calls onSubmit with the entered code', async () => {
    const onSubmit = vi.fn()
    function Local() {
      const otpForm = useForm<{ code: string }>({ defaultValues: { code: '' } })
      return (
        <AuthOtpStep
          channel={{ kind: 'telegram' }}
          otpForm={otpForm}
          loading={false}
          onSubmit={onSubmit}
          onBack={vi.fn()}
          onResend={noopResend}
        />
      )
    }
    const { container } = render(<Local />)
    const input = screen.getByTestId('auth-telegram-otp-input')
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(input, { target: { value: '123456' } })
    fireEvent.submit(container.querySelector('form')!)
    await new Promise((r) => setTimeout(r, 0))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ code: '123456' }),
      expect.anything(),
    )
  })
})

// Guard: the second, near-duplicate component must be gone from the barrel.
//
// Asserted against the SOURCE, not by importing the barrel at runtime: `import('..')`
// pulls the whole auth-step module graph (every step component + its deps) just to read
// one key, which under a loaded parallel run blew the 5s timeout and made this file
// flaky. The claim here is structural, so read the structure.
describe('steps barrel', () => {
  const stepsDir = path.resolve(__dirname, '..')

  it('no longer exports AuthTelegramOtpStep', () => {
    const barrel = fs.readFileSync(path.join(stepsDir, 'index.ts'), 'utf8')
    // Strip comments first — the barrel deliberately DOCUMENTS the removal, and that
    // note is worth keeping; only the executable exports are the subject here.
    const code = barrel.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(code).not.toMatch(/AuthTelegramOtpStep/)
    // A wildcard re-export could smuggle it back in without naming it.
    expect(code).not.toMatch(/export\s+\*/)
  })

  it('the component file itself is gone', () => {
    expect(fs.existsSync(path.join(stepsDir, 'AuthTelegramOtpStep.tsx'))).toBe(false)
  })
})

void React
