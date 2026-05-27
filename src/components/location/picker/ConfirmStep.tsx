'use client'

import { useMemo } from 'react'
import { Check, MapPin } from 'lucide-react'
import type { AccessNotes, Location } from '@/lib/location/types'
import { computeArrivalReadiness } from '@/lib/location/arrival-readiness'
import { computeLocationQualityScore } from '@/lib/location/quality'
import { ArrivalDetailsForm } from './ArrivalDetailsForm'
import { ArrivalReadinessBadge } from '../ArrivalReadinessBadge'
import { QualityScoreBar } from '../QualityScoreBar'
import { StepHeader } from './StepHeader'

/**
 * Phase C4.3 — extracted from LocationPicker 613-LoC monolith.
 *
 * Final confirm step of the location-picker flow. Shows the resolved
 * address with arrival-readiness badge + optional arrival-notes form
 * (intercom / floor / entrance) + a live-recomputed quality bar.
 *
 * The quality score is recomputed on every accessNotes edit so the
 * owner sees the impact of adding details before they confirm.
 */
interface ConfirmStepProps {
  draft: Location
  accessNotes: AccessNotes
  onAccessNotesChange: (n: AccessNotes) => void
  onConfirm: () => void
  onBack: () => void
  askArrivalNotes: boolean
  arrivalIntent: 'at_home' | 'studio'
  onCancel?: () => void
}

export function ConfirmStep({
  draft,
  accessNotes,
  onAccessNotesChange,
  onConfirm,
  onBack,
  askArrivalNotes,
  arrivalIntent,
  onCancel,
}: ConfirmStepProps) {
  const quality = useMemo(
    () =>
      computeLocationQualityScore({
        precisionLevel: draft.precisionLevel,
        geoSource: draft.geoSource,
        accessNotes,
        landmark: draft.landmarkFallback,
        // We don't have a confidence field on the picker draft yet;
        // DaData quality feeds into precisionLevel already, so passing
        // `null` here just skips the confidence contribution.
        confidence: null,
        geoUpdatedAt: new Date().toISOString(),
      }),
    [draft.precisionLevel, draft.geoSource, accessNotes, draft.landmarkFallback],
  )

  const readiness = useMemo(
    () =>
      computeArrivalReadiness({
        precisionLevel: draft.precisionLevel,
        accessNotes,
        viewerIsOwnerOrStaff: true, // picker is always the owner's view
      }),
    [draft.precisionLevel, accessNotes],
  )

  return (
    <div className="space-y-3">
      <StepHeader title="Проверьте адрес" onBack={onBack} />
      <div className="rounded-xl border border-border-rest bg-white p-3">
        <div className="flex items-start gap-2">
          <MapPin size={16} className="mt-0.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-[14px] font-medium text-foreground">{draft.displayAddress}</p>
            {draft.landmarkFallback && (
              <p className="mt-0.5 text-[12px] text-text-muted">{draft.landmarkFallback}</p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <ArrivalReadinessBadge state={readiness} compact />
            </div>
          </div>
        </div>
      </div>
      {askArrivalNotes && (
        <ArrivalDetailsForm
          value={accessNotes}
          onChange={onAccessNotesChange}
          intent={arrivalIntent}
        />
      )}
      <QualityScoreBar score={quality} />
      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-border-rest bg-white py-3 text-[14px] font-medium text-foreground"
          >
            Отмена
          </button>
        )}
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 rounded-full bg-primary py-3 text-[14px] font-semibold text-white transition-colors hover:bg-primary/90"
        >
          <span className="inline-flex items-center justify-center gap-1.5">
            <Check size={16} /> Подтвердить
          </span>
        </button>
      </div>
    </div>
  )
}
