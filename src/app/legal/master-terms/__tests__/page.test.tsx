import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/hooks/useLegalInfo', () => ({
  useLegalInfo: vi.fn(() => null),
}))

import MasterTermsPage from '../page'

describe('MasterTermsPage — 422-ФЗ + 54-ФЗ + 152-ФЗ master operator compliance', () => {
  it('cites 422-ФЗ ст.14 ч.3 чек deadline + 9th day rule', () => {
    render(<MasterTermsPage />)
    expect(screen.getByText(/9-го числа месяца/)).toBeInTheDocument()
    expect(screen.getByText(/422-ФЗ ст.14 ч.3/)).toBeInTheDocument()
  })

  it('cites НК ст.129.13 fine 20%/100% for missed чек', () => {
    render(<MasterTermsPage />)
    expect(screen.getByText(/20 %/)).toBeInTheDocument()
    expect(screen.getByText(/НК РФ ст.129.13/)).toBeInTheDocument()
  })

  it('explicitly states Платформа NOT a 54-ФЗ agent (current position)', () => {
    render(<MasterTermsPage />)
    expect(
      screen.getByText(/не выступает агентом по 54-ФЗ/),
    ).toBeInTheDocument()
  })

  it('declares 30-day notice if 54-ФЗ position changes', () => {
    render(<MasterTermsPage />)
    expect(
      screen.getByText(/уведомлением Мастеров не позднее чем за 30 календарных дней/),
    ).toBeInTheDocument()
  })

  it('cites 422-ФЗ ст.10 НПД rates (4% / 6%) with correct framing', () => {
    render(<MasterTermsPage />)
    // Correct framing: 4% от физлиц, 6% от ИП и юрлиц (NOT "4% if you're a физ.лицо")
    expect(
      screen.getByText(/4 % с доходов, полученных от физических лиц/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/6 % с доходов, полученных от индивидуальных предпринимателей и юридических лиц/),
    ).toBeInTheDocument()
  })

  it('cites 422-ФЗ ст.4 ч.2 п.8 income limit 2.4M RUB', () => {
    render(<MasterTermsPage />)
    expect(screen.getByText(/2 400 000 ₽/)).toBeInTheDocument()
    expect(screen.getByText(/422-ФЗ ст.4 ч.2 п.8/)).toBeInTheDocument()
  })

  it('cites tags 1057 / 1222 for ИП agent receipts', () => {
    render(<MasterTermsPage />)
    expect(screen.getByText(/1057 \/ 1222/)).toBeInTheDocument()
  })

  it('flags master as separate 152-ФЗ ст.3 п.2 operator', () => {
    render(<MasterTermsPage />)
    expect(
      screen.getByText(/самостоятельным оператором персональных данных/),
    ).toBeInTheDocument()
    expect(screen.getByText(/152-ФЗ ст.3 п.2/)).toBeInTheDocument()
  })

  it('cites СанПиН 2.1.3678-20 for solarium age restriction', () => {
    render(<MasterTermsPage />)
    // СанПиН appears in both intro disclaimer and section 3 text — assert ≥1 match.
    expect(screen.getAllByText(/СанПиН 2.1.3678-20/).length).toBeGreaterThan(0)
  })
})
