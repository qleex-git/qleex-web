import { api, turnstileHeaders } from './helpers'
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
  /**
   * Step 1 of add-email flow. Triggers OTP send to `email`. Carries a
   * Turnstile token bound to the `EMAIL_ADD_REQUEST` action — backend
   * `EmailManagementController.add` verifies the token has the matching
   * action embedded by Cloudflare. Pass `null` only in test contexts where
   * the backend Turnstile is disabled.
   */
  requestAdd: (email: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/app/me/email/add', { email }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  /** Step 2 of add-email flow. Submits OTP; on success backend creates the verified EMAIL identity. */
  verifyAdd: (email: string, code: string) =>
    api.post<ApiResponse<null>>('/app/me/email/verify-add', { email, code }),

  /**
   * Step 1 of change-email flow. Triggers OTP send to the NEW address;
   * requires step-up auth. Carries a Turnstile token bound to the
   * `EMAIL_CHANGE_REQUEST` action — separate from add so a token issued
   * for one form cannot be replayed against the other.
   */
  requestChange: (newEmail: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/app/me/email/change-request', { newEmail }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  /**
   * Step 2 of change-email flow. Submits OTP; on success swaps the identity
   * + emits revert alert. Wire shape: `{ newEmail, code }` — matches the
   * backend's EmailChangeVerifyDto. (Previously the backend bound this to
   * EmailVerifyDto.email — a latent 400 Bad Request when the flag flipped
   * on. Fixed in Stage 3 review H3.)
   */
  confirmChange: (newEmail: string, code: string) =>
    api.post<ApiResponse<null>>('/app/me/email/change-confirm', { newEmail, code }),

  /**
   * Atomically consumes the revert token + rolls back the identity. Only
   * fired when the user explicitly clicks the confirm button on the
   * Next.js-rendered `/email/revert` page. The GET endpoint at the same
   * URL is intentionally NOT exposed in this client — mailbox security
   * scanners (Gmail Safe Links / Microsoft ATP) pre-fetch every link in
   * incoming email, and a frontend method that fetched + rendered the
   * GET response would defeat the scanner-safe split. The Next.js page
   * IS the GET-render layer; backend single-use guarantee on POST via
   * UPDATE-RETURNING; second click returns 410-equivalent.
   */
  executeRevert: (token: string) =>
    api.post<ApiResponse<null>>('/public/email/revert', { token }),
}
