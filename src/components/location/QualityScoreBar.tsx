'use client'

import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Sparkles, ArrowUp } from 'lucide-react'
import type { LocationQualityScore } from '@/lib/location/types'

interface QualityScoreBarProps {
  score: LocationQualityScore
  /** When true, hide the suggestions list and render just the bar. */
  hideSuggestions?: boolean
  className?: string
}

/**
 * Optimistic 0–100 quality bar + actionable suggestions. Shown in
 * AddressPicker and master/salon edit so the owner sees the
 * impact of adding entrance / landmark / using DaData without waiting
 * for a round-trip.
 *
 * Colour bands match the ScoreBadge in /admin/location-quality:
 *   80..100 success
 *   50..79  warning
 *   0..49   error
 */
export function QualityScoreBar({ score, hideSuggestions = false, className }: QualityScoreBarProps) {
  const pct = Math.max(0, Math.min(100, score.score))
  const tone = pct >= 80 ? 'success' : pct >= 50 ? 'warning' : 'error'
  const barColour =
    tone === 'success'
      ? 'bg-state-success'
      : tone === 'warning'
        ? 'bg-state-warning'
        : 'bg-state-error'
  const textColour =
    tone === 'success'
      ? 'text-state-success'
      : tone === 'warning'
        ? 'text-state-warning'
        : 'text-state-error'

  return (
    <Card variant="flat" padding="none" className={cn('rounded-xl p-3', className)}>
      <div className="flex items-center gap-2">
        <Sparkles size={14} className={cn('shrink-0', textColour)} />
        <span className="text-sm font-medium text-foreground">Качество адреса</span>
        <span className={cn('ml-auto text-sm font-semibold', textColour)}>{pct}/100</span>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-tinted"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Качество адреса ${pct} из 100`}
      >
        <div
          className={cn('h-full rounded-full transition-all', barColour)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {!hideSuggestions && score.suggestions.length > 0 && (
        <ul className="mt-3 space-y-1">
          {score.suggestions.slice(0, 3).map((s) => (
            <li
              key={s.code}
              className="flex items-start gap-2 text-xs text-text-muted"
            >
              <ArrowUp size={11} className="mt-0.5 shrink-0 text-primary" />
              <span className="flex-1">{s.message}</span>
              <span className="shrink-0 font-medium text-primary">+{s.scoreImpact}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
