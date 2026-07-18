import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/** A persisted client-demand «notify me when masters appear in this city» subscription. */
export interface CityWaitlistSubscription {
  id: string
  cityName: string
  citySlug: string | null
  query: string | null
  subscribed: boolean
  createdAt: string
}

export const cityWaitlistApi = {
  /**
   * Record client demand for masters in a city — the empty-catalog «сообщить, когда
   * появятся мастера» funnel. Public endpoint: anonymous visitors are first-class
   * (their demand is still counted); an authenticated caller is associated by the
   * server from the JWT. Idempotent for authenticated users.
   */
  subscribe: (body: { cityName: string; citySlug?: string; query?: string }) =>
    api.post<ApiResponse<CityWaitlistSubscription>>('/public/city-waitlist', body),
}
