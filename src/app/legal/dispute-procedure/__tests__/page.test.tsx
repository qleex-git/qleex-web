import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/hooks/useLegalInfo', () => ({
  useLegalInfo: vi.fn(() => null),
}))

import DisputeProcedurePage from '../page'

describe('DisputeProcedurePage — 289-ФЗ ст.13 compliance', () => {
  it('declares 15-day base SLA + 15-day extension (not 30 default)', () => {
    render(<DisputeProcedurePage />)
    expect(
      screen.getByText(/Базовый срок рассмотрения обращения по существу/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Продление однократно ещё на/)).toBeInTheDocument()
  })

  it('narrows финансовый уполномоченный to bank-related disputes only', () => {
    render(<DisputeProcedurePage />)
    expect(
      screen.getByText(/обслуживания платежа банком/),
    ).toBeInTheDocument()
  })

  it('cites correct госпошлина article (ст.17 ЗоЗПП + ст.333.36 НК РФ)', () => {
    render(<DisputeProcedurePage />)
    expect(
      screen.getByText(/Налогового кодекса РФ/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/статья 17 Закона о защите прав потребителей/),
    ).toBeInTheDocument()
  })

  it('lists РКН as a separate escalation channel for PD complaints', () => {
    render(<DisputeProcedurePage />)
    expect(
      screen.getByText(/обработки персональных данных/),
    ).toBeInTheDocument()
    const { container } = render(<DisputeProcedurePage />)
    expect(container.querySelector('a[href="https://rkn.gov.ru"]')).not.toBeNull()
  })

  it('uses correct retention basis (ст.196 ГК, not ст.5 152-ФЗ)', () => {
    render(<DisputeProcedurePage />)
    expect(screen.getByText(/общий срок исковой давности/)).toBeInTheDocument()
    expect(screen.getByText(/статья 196 ГК РФ/)).toBeInTheDocument()
  })
})
