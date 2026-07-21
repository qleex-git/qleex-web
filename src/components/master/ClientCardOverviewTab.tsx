'use client'

import { useState, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StarRatingInput } from '@/components/master/StarRatingInput'
import { PredictedRebookingCard } from '@/components/master/PredictedRebookingCard'
import { useUpsertClientNote, useTags, useAssignTag, useRemoveTag } from '@/hooks/useClientCrm'
import { SEGMENT_META, RISK_META, formatRubles } from '@/lib/crm'
import { cn } from '@/lib/utils'
import { Plus, X } from 'lucide-react'
import type { MasterClient, ClientSegment, ClientRiskLevel } from '@/types/api'

interface ClientCardOverviewTabProps {
  clientId: string
  client: MasterClient
}

export function ClientCardOverviewTab({ clientId, client }: ClientCardOverviewTabProps) {
  const upsert = useUpsertClientNote()
  const { data: allTags } = useTags()
  const assignTag = useAssignTag()
  const removeTag = useRemoveTag()

  // Alert editing moved to a single pinned field in ClientCardSheet (was
  // clobbering the Notes tab's editor — both debounced the same field).

  // Birthday autosave
  const handleBirthdayChange = useCallback(
    (value: string) => {
      if (value) {
        upsert.mutate({ clientId, data: { birthday: value } })
      } else {
        upsert.mutate({ clientId, data: { clearBirthday: true } })
      }
    },
    [clientId, upsert],
  )

  // Rating
  const handleRatingChange = useCallback(
    (rating: number | null) => {
      if (rating != null) {
        upsert.mutate({ clientId, data: { internalRating: rating } })
      } else {
        upsert.mutate({ clientId, data: { clearInternalRating: true } })
      }
    },
    [clientId, upsert],
  )

  // Tags
  const [showTagPicker, setShowTagPicker] = useState(false)
  const assignedTagIds = new Set(client.tags.map((t) => t.id))
  const availableTags = (allTags ?? []).filter((t) => !assignedTagIds.has(t.id))

  return (
    <div data-testid="overview-tab" className="space-y-4 py-2">
      {/* Stat cards */}
      <div data-testid="stat-cards" className="grid grid-cols-2 gap-2">
        <StatCard label="Визиты" value={String(client.totalVisits)} testId="stat-visits" />
        <StatCard label="Потрачено" value={formatRubles(client.totalSpendRubles)} testId="stat-spend" />
        <StatCard label="Средний чек" value={formatRubles(client.avgSpendRubles)} testId="stat-avg" />
        <StatCard
          label="Интервал"
          value={client.avgVisitIntervalDays != null ? `${client.avgVisitIntervalDays} дн` : '—'}
          testId="stat-interval"
        />
      </div>

      {/* Rating */}
      <div data-testid="rating-section" className="space-y-1">
        <p className="text-xs font-medium text-text-muted">Ваша оценка</p>
        <StarRatingInput value={client.internalRating ?? null} onChange={handleRatingChange} />
      </div>

      {/* Birthday */}
      <div data-testid="birthday-section" className="space-y-1">
        {/* eslint-disable-next-line jsx-a11y/label-has-for */}
        <label htmlFor="overview-birthday-input" className="text-xs font-medium text-text-muted">Дата рождения</label>
        <input
          id="overview-birthday-input"
          aria-label="Дата рождения"
          data-testid="birthday-input"
          type="date"
          className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          value={client.birthday ?? ''}
          onChange={(e) => handleBirthdayChange(e.target.value)}
        />
      </div>

      {/* Tags */}
      <div data-testid="tags-section" className="space-y-2">
        <p className="text-xs font-medium text-text-muted">Теги</p>
        <div className="flex flex-wrap gap-1.5">
          {client.tags.map((tag) => (
            <Badge
              key={tag.id}
              data-testid="assigned-tag"
              className="text-xs px-2 py-0.5 rounded-md flex items-center gap-1"
              style={
                tag.color
                  ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` }
                  : undefined
              }
            >
              {tag.name}
              {/* M4: the ✕ was a bare 12px glyph. On coarse pointers it becomes a
                  real 44px box — not an overlapping pseudo-element, because
                  chips sit 6px apart and an invisible expanded area would steal
                  a neighbour's tap and remove the WRONG tag.
                  `-my-1.5` keeps that 44px hit box while capping what it does to
                  the layout: the margin box is 44−12 = 32px, so the chip grows
                  to ~32px on touch instead of a bloated 44px, and the 6px the
                  button overflows on each side lands exactly in the row gap —
                  never on top of another chip. Desktop is untouched. */}
              <button
                type="button"
                data-testid="remove-tag"
                className="-mr-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-70 [@media(pointer:coarse)]:-my-1.5 [@media(pointer:coarse)]:size-11"
                onClick={() => removeTag.mutate({ clientId, tagId: tag.id })}
                aria-label={`Убрать тег ${tag.name}`}
              >
                <X size={12} />
              </button>
            </Badge>
          ))}
          <Button
            data-testid="add-tag-btn"
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs rounded-md"
            onClick={() => setShowTagPicker(!showTagPicker)}
          >
            <Plus size={12} />
          </Button>
        </div>
        {showTagPicker && availableTags.length > 0 && (
          <div data-testid="tag-picker" className="flex flex-wrap gap-1.5 rounded-lg border p-2">
            {availableTags.map((tag) => (
              <Badge
                key={tag.id}
                data-testid="available-tag"
                className="text-xs px-2 py-0.5 rounded-md cursor-pointer hover:opacity-80"
                style={
                  tag.color
                    ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` }
                    : undefined
                }
                onClick={() => {
                  assignTag.mutate({ clientId, tagId: tag.id })
                }}
              >
                + {tag.name}
              </Badge>
            ))}
          </div>
        )}
        {showTagPicker && availableTags.length === 0 && (
          <p className="text-xs text-text-muted">Нет доступных тегов</p>
        )}
      </div>

      {/* Segments & risk */}
      <div data-testid="segments-section" className="flex flex-wrap gap-1.5">
        {SEGMENT_META[client.segment as ClientSegment] && (
          <Badge
            data-testid="segment-badge"
            className={cn('text-xs px-2 py-0.5 rounded-md', SEGMENT_META[client.segment as ClientSegment].className)}
          >
            {SEGMENT_META[client.segment as ClientSegment].label}
          </Badge>
        )}
        {RISK_META[client.riskLevel as ClientRiskLevel] && client.riskLevel !== 'LOW' && (
          <Badge
            data-testid="risk-badge"
            className={cn('text-xs px-2 py-0.5 rounded-md', RISK_META[client.riskLevel as ClientRiskLevel].className)}
          >
            Риск: {RISK_META[client.riskLevel as ClientRiskLevel].label}
          </Badge>
        )}
      </div>

      {/* Predicted rebooking */}
      <PredictedRebookingCard
        avgIntervalDays={client.avgVisitIntervalDays ?? null}
        predictedNextVisit={client.predictedNextVisit ?? null}
        overdueByDays={client.overdueByDays ?? null}
      />
    </div>
  )
}

function StatCard({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div data-testid={testId} className="rounded-xl border p-3 text-center">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  )
}
