import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children, data }: { children: React.ReactNode; data: unknown[] }) => (
    <div data-testid="bar-chart" data-count={data.length}>{children}</div>
  ),
  Bar: () => <div data-testid="bar" />,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}))

import { EarningsChart } from '../EarningsChart'

describe('EarningsChart', () => {
  it('renders bars with data', () => {
    const data = [
      { date: '2026-03-01', totalRubles: 5000, paidBookingsCount: 3 },
      { date: '2026-03-02', totalRubles: 3000, paidBookingsCount: 2 },
    ]
    render(<EarningsChart data={data} />)
    expect(screen.getByTestId('earnings-chart')).toBeInTheDocument()
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument()
    expect(screen.getByTestId('bar')).toBeInTheDocument()
  })

  it('shows empty state when no data', () => {
    render(<EarningsChart data={[]} />)
    expect(screen.getByTestId('earnings-chart-empty')).toBeInTheDocument()
    expect(screen.getByText('Нет данных за период')).toBeInTheDocument()
  })
})
