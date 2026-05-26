import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Client for the phone-management surface introduced in Stage 3 of plan
 * snazzy-swinging-river.md. Mirror of [emailApi].
 *
 * Backend endpoints register via
 * `@ConditionalOnProperty(app.phone.management.enabled)` — when the flag is OFF
 * the surface returns 404 on every route and the frontend `PhoneAddDialog`
 * should remain unmounted (the security page already gates the section
 * separately on the absence of a verified phone identity).
 *
 * Contract notes:
 *  - All `/me/*` endpoints require the standard auth bearer (axios
 *    interceptor handles it).
 *  - 409 + `errorCode = PHONE_ALREADY_TAKEN | PHONE_ALREADY_VERIFIED |
 *    PHONE_CHANGE_COOLDOWN | PHONE_CHANGE_PENDING | PHONE_MANAGEMENT_DISABLED`
 *    come back as ordinary BusinessRuleException → axios `isAxiosError` path.
 *  - SERIALIZABLE-conflict on confirm surfaces as `EMAIL_CHANGE_CONFLICT`
 *    (shared envelope — see backend ErrorCode.kt note). Treat the same as
 *    "retry" client-side.
 *  - `/public/phone/revert` uses `?t=<token>` (not `?token=`) to keep the
 *    SMS body short. Backend accepts only `t`.
 *  - The GET revert endpoint is intentionally NOT exposed here. Backend
 *    renders an HTML confirm page; the user clicks "Отменить смену" which
 *    POSTs back. Including a GET wrapper would defeat the link-preview-
 *    safe split (some carrier MMSCs / spam scanners HEAD/GET SMS links).
 */
export const phoneApi = {
  /** Step 1 of add-phone flow. Triggers OTP SMS to `phone`. */
  requestAdd: (phone: string) =>
    api.post<ApiResponse<null>>('/app/me/phone/add', { phone }),

  /** Step 2 of add-phone flow. Submits OTP; backend creates verified PHONE identity. */
  verifyAdd: (phone: string, code: string) =>
    api.post<ApiResponse<null>>('/app/me/phone/verify-add', { phone, code }),

  /**
   * Step 1 of change-phone flow. Triggers OTP SMS to the NEW number;
   * requires step-up auth. Service-layer 48h cooldown applies — surfaces
   * as 409 + PHONE_CHANGE_COOLDOWN.
   *
   * Wire field: `newPhone` (Stage 3 review H3) — was `phone` previously
   * but the backend DTO was renamed to PhoneChangeRequestDto.newPhone so
   * the OpenAPI shape is self-documenting.
   */
  requestChange: (newPhone: string) =>
    api.post<ApiResponse<null>>('/app/me/phone/change-request', { newPhone }),

  /**
   * Step 2 of change-phone flow. Submits OTP; on success swaps identity
   * + alert SMS to OLD. Wire shape: `{ newPhone, code }`.
   */
  confirmChange: (newPhone: string, code: string) =>
    api.post<ApiResponse<null>>('/app/me/phone/change-confirm', { newPhone, code }),

  /**
   * Stage-3-tail (cancel-from-UI): returns the user's active pending
   * phone change (24h revert window) or `data: null` when none.
   * Both phone numbers are MASKED by the backend; the revert token
   * is intentionally NOT exposed (revert from UI uses `changeCancel`,
   * not the token endpoint). No step-up — pure read.
   */
  getPending: () =>
    api.get<ApiResponse<PendingPhoneChange | null>>('/app/me/phone/pending'),

  /**
   * Stage-3-tail: cancel the user's active pending change from the
   * authenticated UI (alternative to the SMS revert link). Step-up'd.
   * Returns `{ cancelled: false }` when nothing was active (idempotent
   * — caller refetches `getPending` and shows nothing).
   */
  changeCancel: () =>
    api.delete<ApiResponse<{ cancelled: boolean }>>('/app/me/phone/change'),
}

/**
 * Stage-3-tail shape returned by `GET /me/phone/pending`. Both phones
 * are pre-masked server-side (`+7 9•• ••• •• 67`-style) — the FE never
 * sees raw E.164 from this endpoint.
 */
export interface PendingPhoneChange {
  oldPhoneMasked: string
  newPhoneMasked: string
  /** ISO-8601 instant — when the change was confirmed (and SMS sent). */
  createdAt: string
  /** ISO-8601 instant — when the revert window closes (createdAt + 24h). */
  revertExpiresAt: string
}
