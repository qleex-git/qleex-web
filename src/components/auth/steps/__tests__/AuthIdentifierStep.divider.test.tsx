/**
 * AuthIdentifierStep — the "или" divider must only appear when at least one
 * social login (today: Telegram) is available. With Telegram gated off (prod
 * launch) the divider would otherwise hang orphaned above an empty social row.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { AuthIdentifierStep } from '../AuthIdentifierStep'

function Wrapper({ telegramAvailable }: { telegramAvailable: boolean }) {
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
      telegram={{ available: telegramAvailable, loading: false }}
      turnstile={{ token: null, onSuccess: vi.fn(), onExpire: vi.fn() }}
      onModeSwitch={vi.fn()}
      onSubmitPhone={vi.fn()}
      onSubmitEmail={vi.fn()}
      onStartTelegram={vi.fn()}
      onPhoneChange={vi.fn()}
      onPhoneReady={vi.fn()}
      onBack={vi.fn()}
      onGoMagicLink={vi.fn()}
    />
  )
}

describe('AuthIdentifierStep — social divider gating', () => {
  it('hides the "или" divider when no social login is available', () => {
    render(<Wrapper telegramAvailable={false} />)
    expect(screen.queryByText('или')).not.toBeInTheDocument()
    expect(screen.queryByTestId('auth-mode-telegram')).not.toBeInTheDocument()
  })

  it('shows the "или" divider + Telegram button when Telegram is available', () => {
    render(<Wrapper telegramAvailable={true} />)
    expect(screen.getByText('или')).toBeInTheDocument()
    expect(screen.getByTestId('auth-mode-telegram')).toBeInTheDocument()
  })
})
