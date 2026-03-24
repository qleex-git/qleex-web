import { api } from './axios'
import type { ApiResponse } from '@/types/api'
import type { ConsentPreferencesDto, ConsentPreset, UpdateConsentDto } from '@/types/consent'

export const consentApi = {
  getPublic: () =>
    api.get<ApiResponse<ConsentPreferencesDto>>('/public/consent'),

  updatePublic: (dto: UpdateConsentDto) =>
    api.put<ApiResponse<ConsentPreferencesDto>>('/public/consent', dto),

  presetPublic: (preset: ConsentPreset) =>
    api.post<ApiResponse<ConsentPreferencesDto>>('/public/consent/preset', { preset }),

  getAuth: () =>
    api.get<ApiResponse<ConsentPreferencesDto>>('/app/consent'),

  updateAuth: (dto: UpdateConsentDto) =>
    api.put<ApiResponse<ConsentPreferencesDto>>('/app/consent', dto),

  presetAuth: (preset: ConsentPreset) =>
    api.post<ApiResponse<ConsentPreferencesDto>>('/app/consent/preset', { preset }),
}
