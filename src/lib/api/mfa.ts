import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Staff passkey (WebAuthn) self-management — authenticated `/app/me/mfa` surface. Register/list/
 * remove credentials + (re)generate recovery codes. Backend: StaffMfaController. The options
 * endpoints return the browser-facing JSON string (from the Yubico server lib); the FE feeds its
 * `.publicKey` to @simplewebauthn startRegistration, then posts the response JSON back to verify.
 */
export interface StaffCredential {
  id: string
  label: string | null
  createdAt: string
  lastUsedAt: string | null
}

export const mfaApi = {
  registerOptions: () => api.post<ApiResponse<string>>('/app/me/mfa/register/options'),
  registerVerify: (response: string, label?: string | null) =>
    api.post<ApiResponse<null>>('/app/me/mfa/register/verify', { response, label }),
  listCredentials: () => api.get<ApiResponse<StaffCredential[]>>('/app/me/mfa/credentials'),
  removeCredential: (id: string) => api.delete<ApiResponse<null>>(`/app/me/mfa/credentials/${id}`),
  regenerateRecoveryCodes: () => api.post<ApiResponse<string[]>>('/app/me/mfa/recovery-codes'),
}
