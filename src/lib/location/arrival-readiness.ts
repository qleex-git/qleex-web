import type {
  AccessNotes,
  ArrivalReadiness,
  Location,
  PrecisionLevel,
} from './types'

/**
 * Optimistic client-side mirror of
 * `com.qleex.location.ArrivalReadinessService.compute(...)` — same rules,
 * same priority order, so the LocationPicker Step 3 preview can show the
 * badge *before* the payload round-trips to the server.
 *
 * Priority (first match wins, critical for consistency with backend):
 *   1. PRIVACY_HIDDEN — viewer sees GENERALIZED projection
 *   2. LOW_CONFIDENCE — confidence < 0.7
 *   3. STALE          — updatedAt older than 180 days
 *   4. READY          — EXACT + entrance + confidence ≥ 0.8 + fresh (< 90d)
 *   5. NEEDS_DETAILS  — everything else
 *
 * When a signal is missing (no confidence, no updatedAt), we fall through
 * to the default without penalising — "unknown" is not "bad".
 */
export interface ArrivalReadinessInput {
  precisionLevel: PrecisionLevel
  accessNotes?: AccessNotes
  confidence?: number | null
  /** ISO-8601 timestamp of the last geo update. */
  geoUpdatedAt?: string | null
  /** Set by the server for the authenticated owner/staff viewer. */
  viewerIsOwnerOrStaff?: boolean
  /** Clock override for deterministic tests. */
  now?: Date
}

export function computeArrivalReadiness(input: ArrivalReadinessInput): ArrivalReadiness {
  const {
    precisionLevel,
    accessNotes,
    confidence = null,
    geoUpdatedAt = null,
    viewerIsOwnerOrStaff = false,
    now = new Date(),
  } = input

  const hiddenByPrivacy = precisionLevel !== 'EXACT' && !viewerIsOwnerOrStaff
  if (hiddenByPrivacy) return 'PRIVACY_HIDDEN'

  if (confidence != null && confidence < 0.7) return 'LOW_CONFIDENCE'

  const ageDays = geoUpdatedAt ? daysSince(geoUpdatedAt, now) : null
  if (ageDays != null && ageDays > 180) return 'STALE'

  const hasEntrance = !!accessNotes?.entrance?.trim()
  const confidenceOk = confidence == null || confidence >= 0.8
  const fresh = ageDays == null || ageDays < 90

  if (precisionLevel === 'EXACT' && hasEntrance && confidenceOk && fresh) {
    return 'READY'
  }

  return 'NEEDS_DETAILS'
}

/** Convenience wrapper for a full Location object. */
export function readinessForLocation(
  location: Location,
  viewerIsOwnerOrStaff = false,
  now = new Date(),
): ArrivalReadiness {
  return computeArrivalReadiness({
    precisionLevel: location.precisionLevel,
    accessNotes: location.accessNotes,
    // Confidence and geoUpdatedAt are not on the base Location today —
    // when we wire backend DTO updates through, extend Location and pass
    // them here. Without them the helper gracefully falls through to the
    // NEEDS_DETAILS/READY branch based on accessNotes + precision.
    viewerIsOwnerOrStaff,
    now,
  })
}

function daysSince(iso: string, now: Date): number {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return 0
  const ms = now.getTime() - then
  return Math.floor(ms / (1000 * 60 * 60 * 24))
}
