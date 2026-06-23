import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Tier 2 #6 «Налоговая копилка». A displayed НПД reserve over the master's completed-booking income
 * (no money held). All amounts in rubles. Endpoints 404 while the backend `app.tax.enabled` is off.
 */
export interface TaxReserve {
  npdEnabled: boolean
  currentMonthIncomeRubles: number
  /** Estimated НПД to set aside for the current month. */
  currentMonthReserveRubles: number
  /** 3 while the 10 000 ₽ deduction still applies, else 4. */
  effectiveRatePercent: number
  ytdIncomeRubles: number
  annualCeilingRubles: number
  ceilingUsedPercent: number
  overCeiling: boolean
  deductionRemainingRubles: number
  /** ISO date — НПД for the current month is due by the 28th of next month. */
  nextPaymentDeadline: string
}

export interface UpdateTaxSettings {
  npdEnabled?: boolean
  /** Authoritative remaining 10 000 ₽ deduction from «Мой налог»; clearDeduction=true → auto-derive. */
  deductionRemainingRubles?: number
  clearDeduction?: boolean
}

export const taxApi = {
  getReserve: () =>
    api.get<ApiResponse<TaxReserve>>('/app/masters/me/tax/reserve'),

  updateSettings: (data: UpdateTaxSettings) =>
    api.put<ApiResponse<TaxReserve>>('/app/masters/me/tax/settings', data),
}
