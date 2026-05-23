import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/lib/api/legal', () => ({
  legalApi: {
    listCurrentDocuments: vi.fn(() =>
      Promise.resolve([
        { id: 'doc-terms', type: 'TERMS', contentUrl: '/terms' },
        { id: 'doc-privacy', type: 'PRIVACY', contentUrl: '/privacy' },
        { id: 'doc-pd', type: 'PD_CONSENT', contentUrl: '/legal/pd-consent' },
        { id: 'doc-age', type: 'AGE_DECLARATION' },
      ]),
    ),
  },
}))

import { AuthConsentStep } from '../AuthConsentStep'

const baseProps = {
  legalAcceptance: {
    acceptances: [],
    ageDeclared: false,
    marketingOptIn: false,
    ready: false,
  },
  loading: false,
  onLegalAcceptanceChange: vi.fn(),
  onSubmit: vi.fn(),
  onBack: vi.fn(),
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AuthConsentStep', () => {
  it('renders heading "Создание аккаунта" and intro line', () => {
    render(<AuthConsentStep {...baseProps} />)
    expect(screen.getByText('Создание аккаунта')).toBeInTheDocument()
    expect(screen.getByText(/ещё один шаг/i)).toBeInTheDocument()
  })

  it('submit button is disabled until legalAcceptance.ready is true', async () => {
    const { rerender } = render(<AuthConsentStep {...baseProps} />)
    const submit = screen.getByTestId('auth-consent-submit-btn')
    expect(submit).toBeDisabled()

    rerender(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, ready: true }}
      />,
    )
    expect(submit).not.toBeDisabled()
  })

  it('clicking submit calls onSubmit when ready', async () => {
    const onSubmit = vi.fn()
    render(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, ready: true }}
        onSubmit={onSubmit}
      />,
    )
    await userEvent.setup({ delay: null }).click(screen.getByTestId('auth-consent-submit-btn'))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('back button fires onBack', async () => {
    const onBack = vi.fn()
    render(<AuthConsentStep {...baseProps} onBack={onBack} />)
    await userEvent.setup({ delay: null }).click(screen.getByTestId('auth-consent-back-btn'))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('focuses heading on mount (a11y — WCAG 2.1 §3.2.1)', () => {
    render(<AuthConsentStep {...baseProps} />)
    expect(screen.getByText('Создание аккаунта')).toHaveFocus()
  })

  it('shows loading state on submit button when loading=true', () => {
    render(
      <AuthConsentStep
        {...baseProps}
        loading={true}
        legalAcceptance={{ ...baseProps.legalAcceptance, ready: true }}
      />,
    )
    expect(screen.getByTestId('auth-consent-submit-btn')).toHaveTextContent('Создаём')
    expect(screen.getByTestId('auth-consent-submit-btn')).toBeDisabled()
  })
})
