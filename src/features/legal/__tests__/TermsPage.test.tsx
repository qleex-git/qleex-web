import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/payment-visibility', () => ({
  showPaymentProcessingUi: vi.fn(() => false),
}))

vi.mock('@/hooks/useLegalInfo', () => ({
  useLegalInfo: vi.fn(() => null),
}))

import { TermsPage } from '../TermsPage'

describe('TermsPage — 266-ФЗ + 289-ФЗ + ЗоЗПП compliance', () => {
  it('does NOT bundle ПДн consent into Оферта (266-ФЗ Sept 2025)', () => {
    render(<TermsPage />)
    // The legacy bundling line "Регистрация на Платформе означает согласие
    // на обработку ПДн" was a 266-ФЗ violation. After fix:
    expect(
      screen.getByText(/НЕ является согласием на обработку персональных данных/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/отдельным явным действием — отметкой соответствующего чекбокса/),
    ).toBeInTheDocument()
  })

  it('cross-references the standalone PD-consent document', () => {
    render(<TermsPage />)
    const pdConsentLink = screen.getByText(/Согласием на обработку ПДн/)
    expect(pdConsentLink).toBeInTheDocument()
  })

  it('does NOT mention removed Premium-master tier', () => {
    const { container } = render(<TermsPage />)
    expect(container.textContent ?? '').not.toContain('Premium-мастер')
    expect(container.textContent ?? '').not.toContain('Premium-мастеров')
  })

  it('1-day обращение SLA matches dispute-procedure (no 24h promise)', () => {
    render(<TermsPage />)
    // Old «24 часов» response promise contradicted /legal/dispute-procedure.
    expect(screen.getByText(/в течение 1 \(одного\) рабочего дня/)).toBeInTheDocument()
    // The 24h promise must NOT appear.
    const { container } = render(<TermsPage />)
    expect(container.textContent ?? '').not.toContain('24 часов с момента получения')
  })

  it('cites 289-ФЗ ст.13 SLA (15 working days, +15 extension)', () => {
    render(<TermsPage />)
    expect(screen.getByText(/15 рабочих дней/)).toBeInTheDocument()
    expect(screen.getByText(/289-ФЗ ст.13/)).toBeInTheDocument()
  })

  it('cites correct ЗоЗПП госпошлина article (ст.333.36 НК + ст.17 ЗоЗПП)', () => {
    render(<TermsPage />)
    expect(screen.getByText(/333.36 НК РФ/)).toBeInTheDocument()
    expect(screen.getByText(/Закона о защите прав потребителей/)).toBeInTheDocument()
  })

  it('14-day notice for ordinary changes, 30-day for material changes', () => {
    render(<TermsPage />)
    expect(screen.getByText(/14 \(четырнадцать\) календарных дней/)).toBeInTheDocument()
    expect(screen.getByText(/30 календарных дней/)).toBeInTheDocument()
  })

  it('does NOT render literal placeholders like [будет уточнено]', () => {
    const { container } = render(<TermsPage />)
    expect(container.textContent ?? '').not.toContain('[будет уточнено]')
  })
})
