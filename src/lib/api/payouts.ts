import { api } from './helpers'
import type { ApiResponse, PayoutSettingsDto, PayoutSummaryDto, UpdatePayoutSettings, PagePayoutDto } from '@/types/api'

export const payoutsApi = {
  getPayouts: (page = 0, size = 20) =>
    api.get<ApiResponse<PagePayoutDto>>('/app/masters/me/payouts', { params: { page, size } }),

  getSummary: () =>
    api.get<ApiResponse<PayoutSummaryDto>>('/app/masters/me/payouts/summary'),

  getSettings: () =>
    api.get<ApiResponse<PayoutSettingsDto | null>>('/app/masters/me/payout-settings'),

  updateSettings: (data: UpdatePayoutSettings) =>
    api.put<ApiResponse<PayoutSettingsDto>>('/app/masters/me/payout-settings', data),

  validateSettings: (data: UpdatePayoutSettings) =>
    api.post<ApiResponse<string>>('/app/masters/me/payout-settings/validate', data),
}
