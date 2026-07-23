'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/axios'
import { PageHeader } from '@/components/layout/PageHeader'
import { ChevronLeft, AlertTriangle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ArrivalReadinessBadge } from '@/components/location/ArrivalReadinessBadge'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ArrivalReadiness, QualitySuggestion } from '@/lib/location/types'

/** Radix forbids an empty-string item value; this stands in for "all kinds". */
const ALL_KINDS = '__all__'

/**
 * Staff-only dashboard surfacing master + salon profiles with weak
 * location data. Mirrors the backend `AdminLocationQualityController`
 * query contract: threshold / kind / city filters, paginated with a
 * `truncated` flag when the low-quality pool exceeds the page size.
 *
 * The page is deliberately dense — support triages rows here and opens
 * each in a separate tab.
 */

type Kind = 'MASTER' | 'SALON'

interface RowDto {
  id: string
  kind: Kind
  name: string
  city: string | null
  ownerUserId: string
  score: number
  breakdown: {
    precision: number
    source: number
    recency: number
    accessNotes: number
    landmark: number
    confidence: number
  }
  arrivalReadiness: ArrivalReadiness
  listingConsistency: {
    score: number
    issues: string[]
  } | null
  suggestions: QualitySuggestion[]
  precisionLevel: string
  lastUpdatedAt: string | null
}

interface PageDto {
  items: RowDto[]
  total: number
  truncated: boolean
  threshold: number
}

export default function AdminLocationQualityPage() {
  const [threshold, setThreshold] = useState(60)
  const [kind, setKind] = useState<Kind | ''>('')
  const [city, setCity] = useState('')

  const debouncedCity = useDebounced(city, 400)

  const query = useQuery({
    queryKey: ['admin', 'location-quality', threshold, kind || 'ALL', debouncedCity || 'ALL'] as const,
    queryFn: async (): Promise<PageDto> => {
      const res = await api.get('/admin/location-quality', {
        params: {
          threshold,
          ...(kind ? { kind } : {}),
          ...(debouncedCity ? { city: debouncedCity } : {}),
          limit: 200,
        },
      })
      return res.data.data
    },
    staleTime: 30_000,
  })

  const rows = query.data?.items ?? []

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-4">
      <div className="mb-4 flex items-center gap-3">
        <Link
          href="/admin"
          aria-label="Назад в админку"
          className="rounded-full p-1.5 hover:bg-surface-tinted"
        >
          <ChevronLeft size={18} />
        </Link>
        <PageHeader title="Качество адресов" />
      </div>

      <Filters
        threshold={threshold}
        onThresholdChange={setThreshold}
        kind={kind}
        onKindChange={setKind}
        city={city}
        onCityChange={setCity}
      />

      <TotalsBanner data={query.data} />
      {query.isLoading && (
        <div className="flex items-center justify-center py-12 text-text-muted">
          <Loader2 size={20} className="animate-spin" />
        </div>
      )}
      {query.isError && (
        <div className="rounded-xl border border-state-error/30 bg-state-error/10 p-3 text-sm text-state-error">
          Не удалось загрузить данные.
          <button
            type="button"
            onClick={() => query.refetch()}
            className="ml-2 underline"
          >
            Повторить
          </button>
        </div>
      )}
      {!query.isLoading && !query.isError && rows.length === 0 && (
        <Card variant="flat" padding="lg" className="rounded-xl text-center text-sm text-text-muted">
          Нет профилей со score &lt; {threshold}
        </Card>
      )}
      <div className="space-y-2">
        {rows.map((row) => (
          <RowCard key={`${row.kind}:${row.id}`} row={row} />
        ))}
      </div>
    </div>
  )
}

/* ─── Subcomponents ─────────────────────────────────────────────── */

function Filters({
  threshold,
  onThresholdChange,
  kind,
  onKindChange,
  city,
  onCityChange,
}: {
  threshold: number
  onThresholdChange: (v: number) => void
  kind: Kind | ''
  onKindChange: (v: Kind | '') => void
  city: string
  onCityChange: (v: string) => void
}) {
  return (
    <Card variant="flat" padding="none" className="mb-4 flex-row flex-wrap items-end gap-3 p-3">
      <label htmlFor="lq-threshold" className="flex flex-col gap-1 text-xs text-text-muted">
        Порог
        <input
          id="lq-threshold"
          aria-label="Порог"
          type="number"
          min={0}
          max={100}
          value={threshold}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (!Number.isNaN(n)) onThresholdChange(Math.min(100, Math.max(0, n)))
          }}
          className="w-24 rounded-lg border border-border-rest bg-surface-default px-2 py-1 text-sm"
        />
      </label>
      {/* Radix trigger is a <button>, so the caption is a span + aria-labelledby rather
          than a wrapping <label htmlFor> (which would re-dispatch the click). "Все" is a
          real choice, so it rides a sentinel — Radix rejects <SelectItem value="">. */}
      <div className="flex flex-col gap-1 text-xs text-text-muted">
        <span id="lq-kind-label">Тип</span>
        <Select value={kind || ALL_KINDS} onValueChange={(v) => onKindChange(v === ALL_KINDS ? '' : (v as Kind))}>
          <SelectTrigger id="lq-kind" size="sm" aria-labelledby="lq-kind-label">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_KINDS}>Все</SelectItem>
            <SelectItem value="MASTER">Мастер</SelectItem>
            <SelectItem value="SALON">Салон</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <label htmlFor="lq-city" className="flex flex-col gap-1 text-xs text-text-muted">
        Город
        <input
          id="lq-city"
          aria-label="Город"
          type="text"
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          placeholder="Moscow"
          className="rounded-lg border border-border-rest bg-surface-default px-2 py-1 text-sm"
        />
      </label>
    </Card>
  )
}

function TotalsBanner({ data }: { data: PageDto | undefined }) {
  if (!data) return null
  return (
    <p className="mb-3 text-xs text-text-muted">
      Показано {data.items.length} из {data.total}
      {data.truncated && ' — увеличьте порог или уточните фильтр, чтобы увидеть больше'}
    </p>
  )
}

function RowCard({ row }: { row: RowDto }) {
  const { breakdown, suggestions, arrivalReadiness, kind } = row
  return (
    <Card variant="flat" padding="none" className="p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <ScoreBadge score={row.score} />
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium',
                kind === 'MASTER'
                  ? 'border-primary/30 bg-primary/10 text-primary'
                  : 'border-state-info/30 bg-state-info/10 text-state-info',
              )}
            >
              {kind === 'MASTER' ? 'Мастер' : 'Салон'}
            </span>
            <ArrivalReadinessBadge state={arrivalReadiness} compact />
          </div>
          <p className="mt-1 truncate text-sm font-medium text-foreground">{row.name}</p>
          <p className="truncate text-xs text-text-muted">
            {row.city ?? '—'} · {row.precisionLevel}
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1 text-xs text-text-muted">
        <MetricPill label="Точность" value={breakdown.precision} max={30} />
        <MetricPill label="Источник" value={breakdown.source} max={15} />
        <MetricPill label="Свежесть" value={breakdown.recency} max={15} />
        <MetricPill label="Доступ" value={breakdown.accessNotes} max={20} />
        <MetricPill label="Ориентир" value={breakdown.landmark} max={10} />
        <MetricPill label="Confidence" value={breakdown.confidence} max={10} />
      </div>

      {suggestions.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {suggestions.map((s) => (
            <li
              key={s.code}
              className="flex items-start gap-2 rounded-lg bg-surface-tinted px-2 py-1.5 text-text-muted"
            >
              <AlertTriangle size={12} className="mt-0.5 shrink-0 text-state-warning" />
              <span className="flex-1">{s.message}</span>
              <span className="shrink-0 text-xs text-text-muted">+{s.scoreImpact}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 80
      ? 'bg-state-success/10 text-state-success'
      : score >= 50
        ? 'bg-state-warning/10 text-state-warning'
        : 'bg-state-error/10 text-state-error'
  return (
    <span className={cn('inline-flex rounded-full px-2.5 py-1 text-xs font-semibold', color)}>
      {score}
    </span>
  )
}

function MetricPill({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-tinted px-2 py-0.5">
      {label}: <span className="font-medium text-foreground">{value}</span>/<span>{max}</span>
    </span>
  )
}

/* ─── Local hooks ───────────────────────────────────────────────── */

function useDebounced<T>(value: T, delay: number): T {
  const [v, setV] = useState(value)
  // Must be useEffect, not useMemo: useMemo doesn't run the cleanup
  // return value, so the previous timeout would leak on every render
  // and fire stale values. useEffect's cleanup properly cancels.
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), delay)
    return () => window.clearTimeout(t)
  }, [value, delay])
  return v
}
