import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'
import { AnalyticsLineChart } from '../AnalyticsLineChart'
import { AnalyticsBarChart } from '../AnalyticsBarChart'

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

const data = [
  { date: '2024-01-01', value: 10 },
  { date: '2024-01-02', value: 20 },
]

describe('AnalyticsLineChart', () => {
  it('renders without crashing', () => {
    const { container } = render(
      <AnalyticsLineChart
        data={data}
        xKey="date"
        lines={[{ dataKey: 'value', color: '#8b5cf6' }]}
      />
    )
    expect(container).toBeTruthy()
  })
})

describe('AnalyticsBarChart', () => {
  it('renders without crashing', () => {
    const { container } = render(
      <AnalyticsBarChart
        data={data}
        xKey="date"
        bars={[{ dataKey: 'value', color: '#8b5cf6' }]}
      />
    )
    expect(container).toBeTruthy()
  })

  it('handles empty data without crashing', () => {
    const { container } = render(
      <AnalyticsBarChart data={[]} xKey="date" bars={[{ dataKey: 'value', color: '#8b5cf6' }]} />
    )
    expect(container).toBeTruthy()
  })
})
