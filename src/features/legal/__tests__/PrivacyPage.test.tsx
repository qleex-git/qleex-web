import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/payment-visibility', () => ({
  showPaymentProcessingUi: vi.fn(() => false),
}))

vi.mock('@/hooks/useLegalInfo', () => ({
  useLegalInfo: vi.fn(() => null),
}))

import { PrivacyPage } from '../PrivacyPage'

describe('PrivacyPage — 152-ФЗ ст.18.1 ч.2 disclosure completeness', () => {
  it('renders all 14 mandatory sections', () => {
    render(<PrivacyPage />)
    // Section headings appear in both TOC and main body — getAllByText
    // tolerates the duplication.
    const headings = [
      /Категории субъектов/,
      /Категории персональных данных/,
      /Цели обработки/,
      /Правовые основания/,
      /Способы обработки/,
      /Перечень действий/,
      /Сроки хранения/,
      /Передача данных третьим/,
      /Трансграничная передача/,
      /Меры по защите/,
      /Права субъекта/,
      /Cookie и аналогичные/,
      /Ответственный за обработку/,
      /Изменение Политики/,
    ]
    for (const h of headings) {
      expect(screen.getAllByText(h).length).toBeGreaterThan(0)
    }
  })

  it('exposes 152-ФЗ ст.14 + ст.17 rights enumeration', () => {
    render(<PrivacyPage />)
    expect(screen.getAllByText(/152-ФЗ ст.14, ст.17/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Получать информацию/)).toBeInTheDocument()
    expect(screen.getByText(/уточнения, блокирования или уничтожения/)).toBeInTheDocument()
    expect(screen.getByText(/Отозвать согласие/)).toBeInTheDocument()
    expect(screen.getByText(/исключительно автоматизированной/)).toBeInTheDocument()
    expect(screen.getByText(/Обжаловать действия или бездействие/)).toBeInTheDocument()
    expect(screen.getByText(/возмещения причинённых убытков/)).toBeInTheDocument()
  })

  it('explicitly states cross-border transfer is NOT performed', () => {
    render(<PrivacyPage />)
    expect(
      screen.getByText(/Трансграничная передача ПДн Оператором НЕ осуществляется/),
    ).toBeInTheDocument()
  })

  it('cites correct retention periods (5 years for primary records, not 3)', () => {
    render(<PrivacyPage />)
    // НК ст.23 + 402-ФЗ ст.29
    expect(screen.getByText(/5 лет с даты совершения операции/)).toBeInTheDocument()
    expect(screen.getAllByText(/НК РФ ст.23/).length).toBeGreaterThan(0)
  })

  it('называет оператором ИП, а не юрлицо, и не обещает будущую регистрацию', () => {
    // До 2026-07-31 Политика утверждала, что оператор — «юридическое лицо, реквизиты
    // которого будут опубликованы после регистрации», и что сервис работает в закрытом
    // режиме. ИП зарегистрирован, сервис открыт — обе формулировки стали неправдой.
    render(<PrivacyPage />)
    expect(
      screen.getAllByText(/индивидуальным предпринимателем/i).length,
    ).toBeGreaterThan(0)
    expect(screen.queryByText(/публикуются после регистрации юридического лица/)).toBeNull()
    expect(screen.queryByText(/закрытом режиме/)).toBeNull()
  })

  it('ссылается на 152-ФЗ ст.3 п.2 — ИП является оператором ПДн наравне с юрлицом', () => {
    render(<PrivacyPage />)
    expect(screen.getAllByText(/152-ФЗ ст\.3 п\.2/).length).toBeGreaterThan(0)
  })

  it('does NOT render literal placeholders like [будет уточнено]', () => {
    const { container } = render(<PrivacyPage />)
    expect(container.textContent ?? '').not.toContain('[будет уточнено]')
  })

  it('explicitly excludes special categories of PD (152-ФЗ ст.10)', () => {
    render(<PrivacyPage />)
    expect(screen.getByText(/Специальные категории ПДн/)).toBeInTheDocument()
    expect(screen.getByText(/НЕ собирает/)).toBeInTheDocument()
  })

  it('mentions Sept-2025 ст.9 amendment (separate consent document)', () => {
    render(<PrivacyPage />)
    expect(screen.getByText(/266-ФЗ/)).toBeInTheDocument()
  })
})
