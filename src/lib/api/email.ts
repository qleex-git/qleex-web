import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Client for the email-management surface introduced in Phase 0 of the
 * email-system rollout (`docs/plans/email-system.md` §1). Backend endpoints
 * register via `@ConditionalOnProperty(app.email.management.enabled)` — when
 * the flag is OFF the surface returns 404 on every route and the frontend
 * `EmailAddDialog` should remain unmounted.
 *
 * Contract notes:
 *  - All `/me/*` endpoints require the standard auth bearer; the axios
 *    interceptor handles that.
 *  - 409 + `errorCode = EMAIL_ALREADY_TAKEN | EMAIL_ALREADY_VERIFIED |
 *    EMAIL_CHANGE_COOLDOWN | EMAIL_CHANGE_PENDING` come back as ordinary
 *    BusinessRuleException → axios `isAxiosError` path with
 *    `error.response.data.errorCode` + `.error` populated.
 *  - The two `/public/email/revert` routes are split intentionally: GET
 *    renders a confirm page (so mailbox-scanner pre-fetch cannot consume
 *    the single-use token), POST is what actually rolls back the change.
 */
export const emailApi = {
  /** Step 1 of add-email flow. Triggers OTP send to `email`. */
  requestAdd: (email: string) =>
    api.post<ApiResponse<null>>('/app/me/email/add', { email }),

  /** Step 2 of add-email flow. Submits OTP; on success backend creates the verified EMAIL identity. */
  verifyAdd: (email: string, code: string) =>
    api.post<ApiResponse<null>>('/app/me/email/verify-add', { email, code }),

  /** Step 1 of change-email flow. Triggers OTP send to the NEW address; requires step-up auth. */
  requestChange: (newEmail: string) =>
    api.post<ApiResponse<null>>('/app/me/email/change-request', { newEmail }),

  /** Step 2 of change-email flow. Submits OTP; on success swaps the identity + emits revert alert. */
  confirmChange: (newEmail: string, code: string) =>
    api.post<ApiResponse<null>>('/app/me/email/change-confirm', { newEmail, code }),

  /**
   * GET — verifies the token shape + window without consuming. Mailbox
   * scanners (Gmail Safe Links / Microsoft ATP) pre-fetch every link in
   * incoming email; this route renders an HTML confirm page so the scanner's
   * GET never fires the irreversible POST below.
   *
   * Returns the rendered HTML directly, NOT a JSON payload. Wrap with
   * `responseType: 'text'` so axios doesn't try to JSON-parse the response.
   * The confirm page is rendered server-side by the backend Thymeleaf layer
   * and contains a `<form method="POST">` that calls the route below.
   */
  lookupRevert: (token: string) =>
    api.get<string>('/public/email/revert', {
      params: { token },
      responseType: 'text',
    }),

  /**
   * POST — atomically consumes the revert token + rolls back the identity.
   * Only fired when the user explicitly clicks the confirm button on the
   * page rendered by `lookupRevert`. Single-use guarantee on the backend
   * via UPDATE-RETURNING; second click returns 410-equivalent.
   */
  executeRevert: (token: string) =>
    api.post<ApiResponse<null>>('/public/email/revert', { token }),
}
