'use client'

// F101: migrated to `next/image` (prod hosts now in next.config.ts remotePatterns).

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import type { SalonMasterStatsRow } from '@/types/api'
import { Star, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type SortKey = 'totalBookings' | 'gmvKopecks' | 'completionRate' | 'avgRating' | 'uniqueClients'

interface Props {
  rows: SalonMasterStatsRow[]
}

const columns: { key: SortKey; label: string; shortLabel: string }[] = [
  { key: 'totalBookings', label: 'Записи', shortLabel: 'Записи' },
  { key: 'gmvKopecks', label: 'Выручка', shortLabel: 'Выручка' },
  { key: 'completionRate', label: 'Завершено', shortLabel: 'Заверш.' },
  { key: 'avgRating', label: 'Рейтинг', shortLabel: 'Рейтинг' },
  { key: 'uniqueClients', label: 'Клиенты', shortLabel: 'Клиенты' },
]

function sortCompare(a: SalonMasterStatsRow, b: SalonMasterStatsRow, key: SortKey, desc: boolean): number {
  const av = a[key]
  const bv = b[key]
  // nulls to bottom always
  if (av == null && bv == null) return 0
  if (av == null) return 1
  if (bv == null) return -1
  const diff = (av as number) - (bv as number)
  return desc ? -diff : diff
}

function formatMoney(kopecks: number): string {
  return (kopecks / 100).toLocaleString('ru-RU') + ' ₽'
}

function formatRate(rate: number | null): string {
  return rate != null ? `${Math.round(rate)}%` : '—'
}

function formatRating(rating: number | null): string {
  return rating != null ? rating.toFixed(1) : '—'
}

export function MasterBreakdownTable({ rows }: Props) {
  const router = useRouter()
  const [sortKey, setSortKey] = useState<SortKey>('gmvKopecks')
  const [sortDesc, setSortDesc] = useState(true)

  const sorted = useMemo(
    () => [...rows].sort((a, b) => sortCompare(a, b, sortKey, sortDesc)),
    [rows, sortKey, sortDesc],
  )

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDesc(d => !d)
    } else {
      setSortKey(key)
      setSortDesc(true)
    }
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-rest py-8">
        <p className="text-sm text-foreground/50">Нет данных по мастерам</p>
      </div>
    )
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block" data-testid="master-breakdown-table">
        <Card variant="flat" padding="none" className="overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border-rest bg-surface-tinted/50">
                <th className="px-4 py-3 text-xs font-semibold text-foreground/60 uppercase tracking-wide">Мастер</th>
                {columns.map(col => (
                  <th
                    key={col.key}
                    className="px-3 py-3 text-xs font-semibold text-foreground/60 uppercase tracking-wide cursor-pointer select-none hover:text-foreground transition-colors"
                    onClick={() => handleSort(col.key)}
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      {sortKey === col.key && (
                        <ChevronDown size={12} className={cn('transition-transform', !sortDesc && 'rotate-180')} />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map(row => {
                const hasActivity = row.totalBookings > 0
                return (
                  <tr
                    key={row.salonMasterId}
                    className={cn(
                      'border-b border-border-rest last:border-b-0 transition-colors hover:bg-surface-tinted/30 cursor-pointer',
                      !hasActivity && 'opacity-50',
                    )}
                    onClick={() => router.push(`/master/salon/${row.salonMasterId}`)}
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') router.push(`/master/salon/${row.salonMasterId}`) }}
                    data-testid={`breakdown-row-${row.salonMasterId}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {row.avatarUrl ? (
                          <Image src={row.avatarUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-full object-cover" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-tinted text-xs font-semibold text-foreground/50">
                            {row.displayName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-foreground">{row.displayName}</p>
                          {!hasActivity && <p className="text-xs text-foreground/40">Нет записей</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm text-foreground">{row.totalBookings}</td>
                    <td className="px-3 py-3 text-sm text-foreground">{formatMoney(row.gmvKopecks)}</td>
                    <td className="px-3 py-3 text-sm text-foreground">{formatRate(row.completionRate)}</td>
                    <td className="px-3 py-3 text-sm text-foreground">
                      {row.avgRating != null ? (
                        <span className="inline-flex items-center gap-0.5">
                          {formatRating(row.avgRating)} <Star size={11} className="fill-accent text-accent" />
                          <span className="ml-1 text-xs text-foreground/40">({row.reviewCount})</span>
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-3 py-3 text-sm text-foreground">{row.uniqueClients}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-2" data-testid="master-breakdown-cards">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-medium text-foreground/50 uppercase tracking-wide">По мастерам</p>
          <Select
            value={sortKey}
            onValueChange={v => { setSortKey(v as SortKey); setSortDesc(true) }}
          >
            <SelectTrigger size="sm" className="h-11 w-auto text-xs" aria-label="Сортировка">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {columns.map(col => (
                <SelectItem key={col.key} value={col.key}>{col.shortLabel}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {sorted.map(row => {
          const hasActivity = row.totalBookings > 0
          return (
            <Card
              key={row.salonMasterId}
              variant="flat"
              padding="sm"
              className={cn(
                'cursor-pointer hover:shadow-[var(--shadow-elevated)] transition-all',
                !hasActivity && 'opacity-50',
              )}
              onClick={() => router.push(`/master/salon/${row.salonMasterId}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  // Space scrolls the page on a non-button element.
                  e.preventDefault()
                  router.push(`/master/salon/${row.salonMasterId}`)
                }
              }}
              data-testid={`breakdown-card-${row.salonMasterId}`}
            >
              <div className="flex items-center gap-2.5 mb-3">
                {row.avatarUrl ? (
                  <Image src={row.avatarUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-full object-cover" />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-tinted text-xs font-semibold text-foreground/50">
                    {row.displayName.charAt(0)}
                  </div>
                )}
                <p className="text-sm font-semibold text-foreground">{row.displayName}</p>
              </div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                <MiniStat label="Записи" value={String(row.totalBookings)} />
                <MiniStat label="Выручка" value={formatMoney(row.gmvKopecks)} />
                <MiniStat label="Завершено" value={formatRate(row.completionRate)} />
                <MiniStat label="Рейтинг" value={row.avgRating != null ? `${formatRating(row.avgRating)} ★` : '—'} />
              </div>
            </Card>
          )
        })}
      </div>
    </>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-foreground/50">{label}</p>
      <p className="text-sm font-semibold text-foreground">{value}</p>
    </div>
  )
}
