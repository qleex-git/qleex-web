/**
 * AuthIdentifierStep — Telegram-first hierarchy.
 *
 * Telegram is the PRIMARY call to action: it must render BEFORE the email
 * form in DOM order (which is also focus order), carry a real accessible
 * name, and be a genuine <button>. Email stays available as the alternative,
 * below the "или" divider.
 *
 * When Telegram is unavailable (flag off, or inside the Telegram Mini App
 * where auto-auth already applies) the CTA and the divider both disappear and
 * email is the only thing on screen — see AuthIdentifierStep.divider.test.tsx
 * for the divider-orphan half of that contract.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { AuthIdentifierStep } from '../AuthIdentifierStep'

vi.mock('@/components/auth/CaptchaWidget', () => ({
  CaptchaWidget: () => <div data-testid="turnstile" />,
}))

function Wrapper({
  telegramAvailable = true,
  telegramLoading = false,
  onStartTelegram = vi.fn(),
}: {
  telegramAvailable?: boolean
  telegramLoading?: boolean
  onStartTelegram?: () => void
}) {
  const emailForm = useForm<{ email: string }>({ defaultValues: { email: '' } })
  return (
    <AuthIdentifierStep
      viewModel={{
        mode: 'email',
        ctx: 'client',
        loading: false,
        canSubmitOtp: true,
        phone: null,
        phoneReady: false,
        emailForm,
      }}
      telegram={{ available: telegramAvailable, loading: telegramLoading }}
      turnstile={{ token: null, onSuccess: vi.fn(), onExpire: vi.fn() }}
      onModeSwitch={vi.fn()}
      onSubmitPhone={vi.fn()}
      onSubmitEmail={vi.fn()}
      onStartTelegram={onStartTelegram}
      onPhoneChange={vi.fn()}
      onPhoneReady={vi.fn()}
      onBack={vi.fn()}
      onGoMagicLink={vi.fn()}
    />
  )
}

describe('AuthIdentifierStep — Telegram-first hierarchy', () => {
  it('renders the Telegram CTA before the email input in DOM/focus order', () => {
    render(<Wrapper telegramAvailable />)
    const tg = screen.getByTestId('auth-mode-telegram')
    const email = screen.getByTestId('auth-email-input')
    // DOCUMENT_POSITION_FOLLOWING (4) => email comes after the Telegram CTA.
    expect(tg.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('exposes the Telegram CTA as a real button with an accessible name', () => {
    render(<Wrapper telegramAvailable />)
    const tg = screen.getByTestId('auth-mode-telegram')
    expect(tg.tagName).toBe('BUTTON')
    expect(tg).toHaveAttribute('type', 'button')
    expect(screen.getByRole('button', { name: /Telegram/i })).toBe(tg)
  })

  it('disables the Telegram CTA while a Telegram login is in flight', () => {
    render(<Wrapper telegramAvailable telegramLoading />)
    expect(screen.getByTestId('auth-mode-telegram')).toBeDisabled()
  })

  it('keeps email reachable as the alternative when Telegram is primary', () => {
    render(<Wrapper telegramAvailable />)
    expect(screen.getByTestId('auth-email-input')).toBeInTheDocument()
    expect(screen.getByTestId('auth-send-code-btn')).toBeInTheDocument()
    expect(screen.getByText('или')).toBeInTheDocument()
  })

  it('falls back to an email-only screen when Telegram is unavailable', () => {
    render(<Wrapper telegramAvailable={false} />)
    expect(screen.queryByTestId('auth-mode-telegram')).not.toBeInTheDocument()
    expect(screen.queryByText('или')).not.toBeInTheDocument()
    expect(screen.getByTestId('auth-email-input')).toBeInTheDocument()
  })
})
