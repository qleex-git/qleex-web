import { api } from './axios'
import type { ApiResponse } from '@/types/api'
import type {
  AudiencePreviewDto,
  CampaignTransitionRequest,
  CreateEmailCampaignRequest,
  EmailCampaignDto,
  EmailCampaignStatus,
  ScheduleCampaignRequest,
  UpdateEmailCampaignRequest,
} from '@/types/admin-email-campaigns'

/**
 * Admin Email-Campaigns API client (PR-§11.5).
 *
 * Surface gated by:
 *  - Backend master flag `app.email.campaigns.enabled` — entire surface
 *    returns 404 when OFF. Detect this and surface a "module disabled"
 *    state in the UI rather than treating it as a generic 404.
 *  - `@PreAuthorize("hasAuthority('PERM_MANAGE_EMAIL_CAMPAIGNS')")` —
 *    non-admin staff get 403. Frontend hides the surface via
 *    `MANAGE_EMAIL_CAMPAIGNS` permission gate in the sidebar nav.
 *
 * V56 two-operator-rule semantics:
 *  - `/approve` rejects 409 `EMAIL_CAMPAIGN_SELF_APPROVAL_FORBIDDEN`
 *    if approver == creator.
 *  - `/schedule` rejects 409 `EMAIL_CAMPAIGN_NOT_APPROVED` if no
 *    /approve has been called.
 *  - `/reject` clears the approval (returns the campaign to review).
 *
 * All mutating endpoints take a `reason` field (audit trail).
 */
export const emailCampaignsApi = {
  list: (params: { page?: number; size?: number; status?: EmailCampaignStatus } = {}) =>
    api.get<ApiResponse<EmailCampaignDto[]>>('/admin/email-campaigns', { params }),

  get: (id: string) =>
    api.get<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}`),

  create: (body: CreateEmailCampaignRequest) =>
    api.post<ApiResponse<EmailCampaignDto>>('/admin/email-campaigns', body),

  update: (id: string, body: UpdateEmailCampaignRequest) =>
    api.put<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}`, body),

  delete: (id: string, reason: string) =>
    api.delete<ApiResponse<void>>(`/admin/email-campaigns/${id}`, { data: { reason } }),

  preview: (id: string) =>
    api.post<ApiResponse<AudiencePreviewDto>>(`/admin/email-campaigns/${id}/preview`),

  approve: (id: string, reason: string) =>
    api.post<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}/approve`, {
      reason,
    } satisfies CampaignTransitionRequest),

  reject: (id: string, reason: string) =>
    api.post<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}/reject`, {
      reason,
    } satisfies CampaignTransitionRequest),

  schedule: (id: string, scheduledAt: string, reason: string) =>
    api.post<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}/schedule`, {
      scheduledAt,
      reason,
    } satisfies ScheduleCampaignRequest),

  cancel: (id: string, reason: string) =>
    api.post<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}/cancel`, {
      reason,
    } satisfies CampaignTransitionRequest),

  pause: (id: string, reason: string) =>
    api.post<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}/pause`, {
      reason,
    } satisfies CampaignTransitionRequest),

  resume: (id: string, reason: string) =>
    api.post<ApiResponse<EmailCampaignDto>>(`/admin/email-campaigns/${id}/resume`, {
      reason,
    } satisfies CampaignTransitionRequest),
}
