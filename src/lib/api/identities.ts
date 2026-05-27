import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Stage-4 connected-accounts API client. Mirror of phone.ts / email.ts
 * shape. Backend gated on `app.identity.management.enabled` — when off,
 * every route returns 404. FE-side flag is `isIdentityManagementEnabled()`.
 *
 * Wire shape uses `newPhone`/`newEmail`-style explicit field names so the
 * OpenAPI surface is self-documenting (Stage 4 H3 fix applied uniformly).
 */

export type ProviderName = 'GOOGLE' | 'APPLE' | 'TELEGRAM' | 'EMAIL' | 'PHONE'

export interface IdentitySummary {
  provider: ProviderName
  maskedSubject: string
  verifiedAt: string
  canDisconnect: boolean
  cannotDisconnectReason: 'USE_DEDICATED_SURFACE' | 'LAST_REMAINING' | null
}

export interface IdentityListResponse {
  identities: IdentitySummary[]
}

export interface ConnectNonceResponse {
  nonce: string
  expiresInSeconds: number
}

export interface TelegramConnectIntent {
  linkToken: string
  deepLink: string
  expiresInSeconds: number
}

export const identitiesApi = {
  list: () => api.get<ApiResponse<IdentityListResponse>>('/app/me/identities'),

  /**
   * Fetch a fresh server-issued nonce before each Google/Apple connect.
   * The nonce is single-use (5-min TTL) and per-user scoped — FE passes it
   * to the SDK as the `nonce` parameter; SDK echoes into id_token; backend
   * consumes + verifies.
   */
  connectNonce: () =>
    api.post<ApiResponse<ConnectNonceResponse>>('/app/me/identities/connect-nonce'),

  connectGoogle: (idToken: string, nonce: string) =>
    api.post<ApiResponse<IdentitySummary>>('/app/me/identities/connect/google', {
      idToken,
      nonce,
    }),

  connectApple: (idToken: string, nonce: string) =>
    api.post<ApiResponse<IdentitySummary>>('/app/me/identities/connect/apple', {
      idToken,
      nonce,
    }),

  /**
   * Issue a Telegram link-token. FE redirects the user same-tab to the
   * returned deeplink (top-company convention for "connect external
   * service" — avoids popup-blocker UX). User taps /start in TG; the
   * bot's `/start link_<token>` handler creates the verified TELEGRAM
   * identity out-of-band. When the user returns to qleex.com,
   * useIdentities refresh-on-mount picks up the new identity row.
   */
  connectTelegram: () =>
    api.post<ApiResponse<TelegramConnectIntent>>('/app/me/identities/connect/telegram'),

  disconnect: (provider: ProviderName) =>
    api.delete<ApiResponse<null>>(`/app/me/identities/${provider.toLowerCase()}`),
}
