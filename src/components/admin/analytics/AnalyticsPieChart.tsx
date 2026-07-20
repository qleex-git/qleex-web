'use client'

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts'

import { chartSeries } from './chartPalette'
import { EmptyState } from '@/components/shared/EmptyState'

interface PieDataItem {
  name: string
  value: number
  color?: string
}

const DEFAULT_COLORS = chartSeries

interface AnalyticsPieChartProps {
  data: PieDataItem[]
  height?: number
}

export function AnalyticsPieChart({ data, height = 280 }: AnalyticsPieChartProps) {
  if (data.length === 0 || data.every((d) => d.value === 0)) {
    return <EmptyState size="inline" className="py-8" title="Нет данных" />
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={50}
          outerRadius={90}
          dataKey="value"
          nameKey="name"
          label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
          labelLine={false}
        >
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={entry.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: '1px solid var(--border)',
            backgroundColor: 'var(--card)',
            fontSize: 12,
          }}
        />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  )
}
