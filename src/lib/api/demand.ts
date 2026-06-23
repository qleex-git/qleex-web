import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Tier 2 #10 «Demand heatmap». Booking density by day-of-week (1=Mon..7=Sun) × hour (0-23, master's
 * timezone). `cells` holds only non-empty buckets; the UI fills the rest of the grid with 0. 404s
 * while the backend `app.demand.enabled` is off.
 */
export interface DemandCell {
  dayOfWeek: number
  hour: number
  count: number
}

export interface DemandHeatmap {
  windowDays: number
  totalBookings: number
  cells: DemandCell[]
  busiest: DemandCell[]
  peakDayOfWeek: number | null
}

export const demandApi = {
  getHeatmap: (windowDays = 90) =>
    api.get<ApiResponse<DemandHeatmap>>('/app/masters/me/demand', { params: { windowDays } }),
}
