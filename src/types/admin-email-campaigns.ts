/**
 * Admin email-campaigns types (PR-§11.5).
 *
 * Manually maintained pending openapi.json regeneration on the backend
 * side — the canonical `docs/openapi.json` predates §11.5 and hasn't
 * been refreshed; once it has, these types should be replaced with
 * `components['schemas']['EmailCampaignDto']` etc. from `api-generated.ts`.
 */

export type EmailCampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'RUNNING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'

export interface EmailCampaignDto {
  id: string
  title: string
  subject: string
  /** Server returns SANITISED HTML (jsoup Safelist applied on write). */
  bodyHtml: string
  /** JSON string — `AudienceSpec` shape on the backend. */
  audienceFilter: string
  status: EmailCampaignStatus
  scheduledAt: string | null
  startedAt: string | null
  completedAt: string | null
  audienceSize: number
  deliveredCount: number
  bounceCount: number
  complaintCount: number
  createdByEmail: string
  createdByRole: string
  /** V56 — UUID of the approver. NULL = "needs review". */
  approvedByUserId: string | null
  /** V56 — timestamp of the most recent approval. */
  approvedAt: string | null
  /** V56 — operator-supplied notes from /approve or /reject. */
  reviewNotes: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateEmailCampaignRequest {
  title: string
  subject: string
  bodyHtml: string
  audienceFilter?: string
  idempotencyKey?: string
}

export interface UpdateEmailCampaignRequest {
  title?: string
  subject?: string
  bodyHtml?: string
  audienceFilter?: string
}

export interface AudiencePreviewDto {
  audienceSize: number
  sampleMaskedEmails: string[]
  capWarning: boolean
  cap: number
}

export interface ScheduleCampaignRequest {
  scheduledAt: string
  reason: string
}

export interface CampaignTransitionRequest {
  reason: string
}
