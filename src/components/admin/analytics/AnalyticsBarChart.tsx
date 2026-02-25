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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface AnalyticsBarChartProps {
  data: any[]
  xKey: string
  bars: Array<{ dataKey: string; color: string; name?: string }>
  height?: number
}

export function AnalyticsBarChart({ data, xKey, bars, height = 300 }: AnalyticsBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis dataKey={xKey} tick={{ fontSize: 11 }} className="text-muted-foreground" />
        <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" width={40} />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: '1px solid hsl(var(--border))',
            backgroundColor: 'hsl(var(--card))',
            fontSize: 12,
          }}
        />
        {bars.map((bar) => (
          <Bar
            key={bar.dataKey}
            dataKey={bar.dataKey}
            fill={bar.color}
            radius={[4, 4, 0, 0]}
            name={bar.name ?? bar.dataKey}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
