'use client'

import { useState, useMemo, useCallback } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export type PeriodPreset = 'week' | 'month' | 'quarter' | 'year'

export interface Period {
  from: string
  to: string
  label: string
}

const PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: 'week', label: 'Неделя' },
  { key: 'month', label: 'Месяц' },
  { key: 'quarter', label: 'Квартал' },
  { key: 'year', label: 'Год' },
]

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function computePeriod(preset: PeriodPreset, offset: number): Period {
  const now = new Date()
  let from: Date
  let to: Date
  let label: string

  switch (preset) {
    case 'week': {
      const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset * 7)
      const dayOfWeek = base.getDay()
      const monday = new Date(base)
      monday.setDate(base.getDate() - ((dayOfWeek + 6) % 7))
      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      from = monday
      to = sunday
      label = `${pad(monday.getDate())}.${pad(monday.getMonth() + 1)} – ${pad(sunday.getDate())}.${pad(sunday.getMonth() + 1)}`
      break
    }
    case 'month': {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
      from = d
      to = new Date(d.getFullYear(), d.getMonth() + 1, 0)
      label = d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
      break
    }
    case 'quarter': {
      const currentQuarter = Math.floor(now.getMonth() / 3)
      const targetQuarter = currentQuarter + offset
      const year = now.getFullYear() + Math.floor(targetQuarter / 4)
      const q = ((targetQuarter % 4) + 4) % 4
      from = new Date(year, q * 3, 1)
      to = new Date(year, q * 3 + 3, 0)
      label = `${q + 1} кв. ${year}`
      break
    }
    case 'year': {
      const y = now.getFullYear() + offset
      from = new Date(y, 0, 1)
      to = new Date(y, 11, 31)
      label = String(y)
      break
    }
  }

  return { from: toDateStr(from), to: toDateStr(to), label }
}

interface PeriodSelectorProps {
  value: Period
  onChange: (period: Period, preset: PeriodPreset) => void
}

export function usePeriodSelector(defaultPreset: PeriodPreset = 'month') {
  const [preset, setPreset] = useState<PeriodPreset>(defaultPreset)
  const [offset, setOffset] = useState(0)

  const period = useMemo(() => computePeriod(preset, offset), [preset, offset])

  const onChangePreset = useCallback((p: PeriodPreset) => {
    setPreset(p)
    setOffset(0)
  }, [])

  const prev = useCallback(() => setOffset((o) => o - 1), [])
  const next = useCallback(() => setOffset((o) => o + 1), [])

  const isCurrentPeriod = offset === 0

  return { preset, period, onChangePreset, prev, next, isCurrentPeriod }
}

export function PeriodSelector({ value, onChange }: PeriodSelectorProps) {
  const [preset, setPresetState] = useState<PeriodPreset>('month')
  const [offset, setOffset] = useState(0)

  const handlePreset = (p: PeriodPreset) => {
    setPresetState(p)
    setOffset(0)
    onChange(computePeriod(p, 0), p)
  }

  const handlePrev = () => {
    const newOffset = offset - 1
    setOffset(newOffset)
    onChange(computePeriod(preset, newOffset), preset)
  }

  const handleNext = () => {
    const newOffset = offset + 1
    setOffset(newOffset)
    onChange(computePeriod(preset, newOffset), preset)
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-1" data-testid="period-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => handlePreset(p.key)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-[--duration-micro] ${
              preset === p.key
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <button
          onClick={handlePrev}
          aria-label="Предыдущий период"
          className="flex size-8 items-center justify-center rounded-lg hover:bg-muted transition-colors duration-[--duration-micro]"
        >
          <ChevronLeft size={16} className="text-muted-foreground" />
        </button>
        <span className="text-xs text-muted-foreground capitalize">{value.label}</span>
        <button
          onClick={handleNext}
          disabled={offset >= 0}
          aria-label="Следующий период"
          className="flex size-8 items-center justify-center rounded-lg hover:bg-muted transition-colors duration-[--duration-micro] disabled:opacity-30"
        >
          <ChevronRight size={16} className="text-muted-foreground" />
        </button>
      </div>
    </div>
  )
}
