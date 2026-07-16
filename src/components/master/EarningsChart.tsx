'use client'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import type { RevenueByDay } from '@/types/api'

interface EarningsChartProps {
  data: RevenueByDay[]
}

function formatDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-')
  return `${d}.${m}`
}

export function EarningsChart({ data }: EarningsChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex aspect-[16/7] min-h-[160px] items-center justify-center text-sm text-foreground/40" data-testid="earnings-chart-empty">
        Нет данных за период
      </div>
    )
  }

  const chartData = data.map((d) => ({
    date: formatDate(d.date),
    totalRubles: d.totalRubles,
    paidBookingsCount: d.paidBookingsCount,
  }))

  // For year view, reduce density of x-axis labels
  const tickInterval = data.length > 90 ? Math.floor(data.length / 12) : data.length > 31 ? 6 : undefined

  return (
    <div data-testid="earnings-chart">
      <ResponsiveContainer width="100%" aspect={16 / 7} minHeight={160}>
        <BarChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-rest)" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }}
            interval={tickInterval}
          />
          <YAxis tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }} width={40} />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: '1px solid var(--color-border-rest)',
              backgroundColor: 'var(--color-card)',
              fontSize: 12,
            }}
            formatter={(value, name) => {
              // Recharts passes ValueType (number | string | (number | string)[])
              // for value and NameType (number | string) for name. We only format
              // the totalRubles series; anything else is passed through unchanged.
              if (name === 'totalRubles' && value != null && typeof value !== 'object') {
                return [`${Number(value).toLocaleString('ru-RU')} ₽`, 'Сумма']
              }
              return [value ?? 0, name]
            }}
          />
          <Bar dataKey="totalRubles" fill="var(--raw-violet)" radius={[3, 3, 0, 0]} name="totalRubles" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
