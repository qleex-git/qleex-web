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

// Helper: compute a birth date 25 years ago in ISO YYYY-MM-DD. Used as
// a stable "definitely adult" value across leap-year boundaries.
function adultBirthDateIso(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 25)
  return d.toISOString().slice(0, 10)
}

const baseProps = {
  legalAcceptance: {
    acceptances: [],
    // iteration-2: derived from DOB server-side; component always reports true
    ageDeclared: true,
    marketingOptIn: false,
    ready: false,
  },
  birthDate: null as string | null,
  loading: false,
  onLegalAcceptanceChange: vi.fn(),
  onBirthDateChange: vi.fn(),
  onSubmit: vi.fn(),
  onBack: vi.fn(),
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AuthConsentStep', () => {
  it('renders heading "Создание аккаунта" and slim subhead', () => {
    render(<AuthConsentStep {...baseProps} />)
    expect(screen.getByText('Создание аккаунта')).toBeInTheDocument()
    expect(screen.getByText(/расскажите немного о себе/i)).toBeInTheDocument()
  })

  it('submit button is disabled until legalAcceptance.ready AND valid birthDate', async () => {
    const { rerender } = render(<AuthConsentStep {...baseProps} />)
    const submit = screen.getByTestId('auth-consent-submit-btn')
    expect(submit).toBeDisabled()

    // ready=true alone is not enough — birthDate still required
    rerender(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, ready: true }}
      />,
    )
    expect(submit).toBeDisabled()

    // ready=true + valid birthDate → enabled
    rerender(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, ready: true }}
        birthDate={adultBirthDateIso()}
      />,
    )
    expect(submit).not.toBeDisabled()
  })

  it('clicking submit calls onSubmit when ready + birthDate valid', async () => {
    const onSubmit = vi.fn()
    render(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, ready: true }}
        birthDate={adultBirthDateIso()}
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
        birthDate={adultBirthDateIso()}
      />,
    )
    expect(screen.getByTestId('auth-consent-submit-btn')).toHaveTextContent('Создаём')
    expect(screen.getByTestId('auth-consent-submit-btn')).toBeDisabled()
  })

  it('birthDate input is disabled until user clicks at least one consent (PD-gate proxy)', () => {
    render(<AuthConsentStep {...baseProps} />)
    const dob = screen.getByTestId('auth-consent-birth-date')
    expect(dob).toBeDisabled()
  })

  it('birthDate input enables after at least one acceptance is present', () => {
    render(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, acceptances: ['doc-pd'] }}
      />,
    )
    expect(screen.getByTestId('auth-consent-birth-date')).not.toBeDisabled()
  })

  it('shows footer disclosure linking to /terms and /privacy (browse-wrap acquaintance)', () => {
    render(<AuthConsentStep {...baseProps} />)
    // Browse-wrap disclosure text uses «подтверждаете, что ознакомлены» — NOT «соглашаетесь»
    expect(screen.getByText(/подтверждаете, что ознакомлены/i)).toBeInTheDocument()
    const termsLinks = screen.getAllByRole('link', { name: /Условиями использования/i })
    expect(termsLinks.length).toBeGreaterThan(0)
    const privacyLinks = screen.getAllByRole('link', { name: /Политикой конфиденциальности/i })
    expect(privacyLinks.length).toBeGreaterThan(0)
  })

  it('shows positive feedback once a valid adult DOB is entered', () => {
    render(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, acceptances: ['doc-pd'] }}
        birthDate={adultBirthDateIso()}
      />,
    )
    expect(screen.getByText(/^Вам \d+ (?:год|года|лет) ✓$/)).toBeInTheDocument()
  })

  it('shows error «Регистрация доступна с 18 лет» for under-18 DOB', () => {
    render(
      <AuthConsentStep
        {...baseProps}
        legalAcceptance={{ ...baseProps.legalAcceptance, acceptances: ['doc-pd'] }}
        birthDate="2015-01-01"
      />,
    )
    expect(screen.getAllByText(/Регистрация доступна с 18 лет/i).length).toBeGreaterThan(0)
  })
})
