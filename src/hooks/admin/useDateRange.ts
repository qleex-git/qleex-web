'use client'

import { useState, useMemo } from 'react'

type Preset = '7d' | '30d' | '90d' | 'custom'

function formatDate(d: Date): string {
  // Wave 11a — split always returns at least one element.
  return d.toISOString().split('T')[0]!
}

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return formatDate(d)
}

export function useDateRange(defaultPreset: Preset = '30d') {
  const [preset, setPreset] = useState<Preset>(defaultPreset)
  const [customFrom, setCustomFrom] = useState(daysAgo(30))
  const [customTo, setCustomTo] = useState(formatDate(new Date()))

  const { from, to } = useMemo(() => {
    switch (preset) {
      case '7d':
        return { from: daysAgo(7), to: formatDate(new Date()) }
      case '30d':
        return { from: daysAgo(30), to: formatDate(new Date()) }
      case '90d':
        return { from: daysAgo(90), to: formatDate(new Date()) }
      case 'custom':
        return { from: customFrom, to: customTo }
    }
  }, [preset, customFrom, customTo])

  return {
    from,
    to,
    preset,
    setPreset,
    customFrom,
    customTo,
    setCustomFrom,
    setCustomTo,
  }
}
