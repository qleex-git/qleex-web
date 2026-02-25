'use client'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface AnalyticsLineChartProps {
  data: any[]
  xKey: string
  lines: Array<{ dataKey: string; color: string; name?: string }>
  height?: number
}

export function AnalyticsLineChart({ data, xKey, lines, height = 300 }: AnalyticsLineChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 11 }}
          className="text-muted-foreground"
          tickFormatter={(v) => {
            if (typeof v === 'string' && v.includes('-')) {
              const parts = v.split('-')
              return `${parts[2]}.${parts[1]}`
            }
            return v
          }}
        />
        <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" width={40} />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: '1px solid hsl(var(--border))',
            backgroundColor: 'hsl(var(--card))',
            fontSize: 12,
          }}
        />
        {lines.map((line) => (
          <Line
            key={line.dataKey}
            type="monotone"
            dataKey={line.dataKey}
            stroke={line.color}
            strokeWidth={2}
            dot={false}
            name={line.name ?? line.dataKey}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
