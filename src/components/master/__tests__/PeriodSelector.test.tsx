import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { PeriodSelector } from '../PeriodSelector'

describe('PeriodSelector', () => {
  const defaultPeriod = { from: '2026-03-01', to: '2026-03-31', label: 'март 2026' }

  it('renders 4 tabs', () => {
    render(<PeriodSelector value={defaultPeriod} onChange={vi.fn()} />)
    const tabs = screen.getByTestId('period-tabs')
    expect(tabs.children).toHaveLength(4)
    expect(screen.getByText('Неделя')).toBeInTheDocument()
    expect(screen.getByText('Месяц')).toBeInTheDocument()
    expect(screen.getByText('Квартал')).toBeInTheDocument()
    expect(screen.getByText('Год')).toBeInTheDocument()
  })

  it('switching tab calls onChange with correct range', () => {
    const onChange = vi.fn()
    render(<PeriodSelector value={defaultPeriod} onChange={onChange} />)
    fireEvent.click(screen.getByText('Неделя'))
    expect(onChange).toHaveBeenCalledTimes(1)
    // Wave 11a — `toHaveBeenCalledTimes(1)` proves index 0 exists.
    const [period, preset] = onChange.mock.calls[0]!
    expect(preset).toBe('week')
    expect(period.from).toBeDefined()
    expect(period.to).toBeDefined()
  })

  it('prev/next changes period and calls onChange', () => {
    const onChange = vi.fn()
    render(<PeriodSelector value={defaultPeriod} onChange={onChange} />)

    fireEvent.click(screen.getByLabelText('Предыдущий период'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const [period] = onChange.mock.calls[0]!
    expect(period.from).toBeDefined()
  })
})
