import { api, getDeviceId, withRegContext, turnstileHeaders } from './helpers'
import type { AccountContext } from './helpers'
import type {
  ApiResponse,
  ClientSelfStats,
  TokenResponse,
  TelegramLoginIntentResponse,
  User,
} from '@/types/api'

export const authApi = {
  requestPhoneOtp: (phone: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/phone/request', { phone }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  verifyPhoneOtp: (phone: string, code: string, context?: AccountContext) =>
    api.post<ApiResponse<TokenResponse>>('/auth/phone/verify',
      { phone, code, deviceId: getDeviceId() },
      withRegContext(context),
    ),

  requestEmailOtp: (email: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/email/request', { email }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  verifyEmailOtp: (email: string, code: string, context?: AccountContext) =>
    api.post<ApiResponse<TokenResponse>>('/auth/email/verify',
      { email, code, deviceId: getDeviceId() },
      withRegContext(context),
    ),

  telegramIntent: (context?: AccountContext) =>
    api.post<ApiResponse<TelegramLoginIntentResponse>>('/auth/telegram/intent', null,
      withRegContext(context),
    ),

  telegramVerify: (sessionToken: string, code: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram/verify', { sessionToken, code, deviceId: getDeviceId() }),

  loginTelegram: (initData: string, context?: AccountContext) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram',
      { initData, deviceId: getDeviceId() },
      withRegContext(context),
    ),

  /**
   * F128 — DEPRECATED. Production callers must use `refreshSession()` from
   * `@/lib/auth-session` (which proxies through the BFF route at
   * `/api/auth/refresh`, where the RT lives in an HttpOnly cookie). This
   * method exists only for tests that exercise the legacy direct-axios path
   * and bypasses the BFF — never call from product code.
   * @deprecated Use refreshSession() from @/lib/auth-session
   */
  refresh: (refreshToken: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/refresh', { refreshToken, deviceId: getDeviceId() }),

  whoami: () => api.get<ApiResponse<User>>('/app/me'),

  updateMe: (data: { name: string; avatarUrl?: string | null }) =>
    api.put<ApiResponse<User>>('/app/me', data),

  deleteAccount: () => api.delete<ApiResponse<User>>('/app/me'),

  restoreAccount: () => api.post<ApiResponse<User>>('/app/me/restore'),

  exportMyData: () => api.post('/app/me/data-export', null, { responseType: 'blob' }),

  getMyStats: () => api.get<ApiResponse<ClientSelfStats>>('/app/me/stats').then(r => r.data.data),
}
