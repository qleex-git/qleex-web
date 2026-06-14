import { computeArrivalReadiness } from './arrival-readiness'
import type {
  AccessNotes,
  GeoSource,
  LocationQualityBreakdown,
  LocationQualityScore,
  PrecisionLevel,
  QualitySuggestion,
} from './types'

/**
 * Optimistic mirror of `com.qleex.location.LocationQualityService.score(...)`.
 *
 * Weights (sum = 100, must match backend):
 *   precision    30
 *   accessNotes  20
 *   recency      15
 *   source       15
 *   landmark     10
 *   confidence   10
 *
 * Used by AddressPicker + salon/master edit to render the QualityScoreBar + nudges
 * before the payload persists — lets the user see the impact of adding
 * `entrance` or picking a DaData suggestion over typing manually.
 *
 * NOTE: if the backend formula ever drifts, expose the derived score in
 * the DTO response and let the client display that instead.
 */
export interface QualityScoreInput {
  precisionLevel: PrecisionLevel
  geoSource?: GeoSource | null
  /** ISO-8601 timestamp; ~Date.now() when editing. */
  geoUpdatedAt?: string | null
  accessNotes?: AccessNotes | null
  landmark?: string | null
  confidence?: number | null
  displayName?: string | null
  now?: Date
}

export function computeLocationQualityScore(input: QualityScoreInput): LocationQualityScore {
  const now = input.now ?? new Date()
  const breakdown: LocationQualityBreakdown = {
    precision: scorePrecision(input.precisionLevel),
    source: scoreSource(input.geoSource ?? null),
    recency: scoreRecency(input.geoUpdatedAt ?? null, now),
    accessNotes: scoreAccessNotes(input.accessNotes ?? null),
    landmark: input.landmark?.trim() ? 10 : 0,
    confidence: scoreConfidence(input.confidence ?? null),
  }
  const total =
    breakdown.precision +
    breakdown.source +
    breakdown.recency +
    breakdown.accessNotes +
    breakdown.landmark +
    breakdown.confidence

  const arrivalReadiness = computeArrivalReadiness({
    precisionLevel: input.precisionLevel,
    accessNotes: input.accessNotes ?? undefined,
    confidence: input.confidence,
    geoUpdatedAt: input.geoUpdatedAt,
    viewerIsOwnerOrStaff: true, // scorecards are always the owner's view
    now,
  })

  return {
    score: total,
    breakdown,
    arrivalReadiness,
    // listingConsistency is server-only — requires phone + hours that the
    // frontend doesn't know at pick time. Leave null for optimistic UI.
    listingConsistency: null,
    suggestions: buildSuggestions(input, now),
  }
}

function scorePrecision(p: PrecisionLevel): number {
  switch (p) {
    case 'EXACT':
      return 30
    case 'GENERALIZED':
      return 18
    case 'AREA':
      return 8
    case 'NONE':
    default:
      return 0
  }
}

function scoreSource(s: GeoSource | null): number {
  switch (s) {
    case 'DADATA':
    case 'GEOCODER_REVERSE':
      return 15
    case 'IMPORT':
      return 12
    case 'BROWSER':
      return 10
    case 'ADMIN_OVERRIDE':
      return 8
    case 'MANUAL':
      return 6
    case null:
    case undefined:
    default:
      return 0
  }
}

function scoreRecency(iso: string | null, now: Date): number {
  if (!iso) return 0
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000)
  if (Number.isNaN(days)) return 0
  if (days < 30) return 15
  if (days < 90) return 12
  if (days < 180) return 8
  if (days < 365) return 4
  return 0
}

function scoreAccessNotes(notes: AccessNotes | null): number {
  if (!notes) return 0
  const weighted: Array<[keyof AccessNotes, number]> = [
    ['entrance', 8],
    ['apartment', 4],
    ['floor', 3],
    ['intercom', 3],
    ['parkingHint', 1],
    ['comment', 1],
  ]
  const sum = weighted.reduce((acc, [key, weight]) => {
    const val = notes[key]
    return val != null && String(val).trim().length > 0 ? acc + weight : acc
  }, 0)
  return Math.min(sum, 20)
}

function scoreConfidence(c: number | null): number {
  if (c == null) return 0
  const clamped = Math.max(0, Math.min(1, c))
  return Math.floor(clamped * 10)
}

function buildSuggestions(input: QualityScoreInput, now: Date): QualitySuggestion[] {
  const out: QualitySuggestion[] = []

  if (!input.accessNotes?.entrance?.trim()) {
    out.push({
      code: 'ADD_ENTRANCE',
      message: 'Добавьте подъезд / вход — клиенты не будут путаться',
      scoreImpact: 8,
    })
  }

  if ((input.confidence ?? 0) < 0.7) {
    out.push({
      code: 'VERIFY_COORDS',
      message: 'Проверьте, что пин указывает на нужное здание',
      scoreImpact: 10,
    })
  }

  const ageDays = input.geoUpdatedAt
    ? Math.floor((now.getTime() - new Date(input.geoUpdatedAt).getTime()) / 86_400_000)
    : null
  if (ageDays != null && ageDays > 180) {
    out.push({
      code: 'UPDATE_STALE',
      message: 'Адрес давно не обновлялся, подтвердите местоположение',
      scoreImpact: 8,
    })
  }

  if (!input.landmark?.trim()) {
    out.push({
      code: 'ADD_LANDMARK',
      message: 'Добавьте ориентир (метро / район)',
      scoreImpact: 10,
    })
  }

  if (
    input.geoSource !== 'DADATA' &&
    input.geoSource !== 'GEOCODER_REVERSE' &&
    input.precisionLevel !== 'NONE'
  ) {
    out.push({
      code: 'NORMALIZE_DADATA',
      message: 'Выберите адрес из подсказок DaData — это нужно для листингов на картах',
      scoreImpact: 15,
    })
  }

  return out
}
