import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/hooks/useLegalInfo', () => ({
  useLegalInfo: vi.fn(() => null),
}))

import RefundPolicyPage from '../page'

describe('RefundPolicyPage — ЗоЗПП ст.32 compliance', () => {
  it('leads with "право потребителя на отказ" + "фактически понесённые расходы"', () => {
    render(<RefundPolicyPage />)
    expect(
      screen.getByText(/Право потребителя на отказ от услуги/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/фактически понесённые им расходы/),
    ).toBeInTheDocument()
  })

  it('does NOT promise a fictional "резервный фонд"', () => {
    const { container } = render(<RefundPolicyPage />)
    expect(container.textContent ?? '').not.toContain('резервного фонда')
    expect(container.textContent ?? '').not.toContain('резервный фонд')
  })

  it('does NOT contain auto-block clause', () => {
    const { container } = render(<RefundPolicyPage />)
    expect(container.textContent ?? '').not.toContain('блокировка дальнейших')
  })

  it('explicitly states удержание не превышает фактических расходов', () => {
    render(<RefundPolicyPage />)
    expect(
      screen.getByText(/не является.{1,3}штрафом/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/превышающем фактические расходы, не имеет силы/),
    ).toBeInTheDocument()
  })

  it('refund timeline: T+1 initiation, 1-10 days for cards', () => {
    render(<RefundPolicyPage />)
    expect(screen.getByText(/1–10 рабочих дней/)).toBeInTheDocument()
    expect(
      screen.getByText(/не позднее.{0,5}1 рабочего дня с момента подтверждения/),
    ).toBeInTheDocument()
  })

  it('cites ЗоЗПП ст.18, ст.28, ст.29, ст.31 for quality issues', () => {
    render(<RefundPolicyPage />)
    expect(
      screen.getByText(/статьями 18, 28, 29, 31 ЗоЗПП/),
    ).toBeInTheDocument()
  })

  it('cross-links dispute-procedure (289-ФЗ)', () => {
    render(<RefundPolicyPage />)
    const { container } = render(<RefundPolicyPage />)
    expect(container.querySelector('a[href="/legal/dispute-procedure"]')).not.toBeNull()
  })
})
