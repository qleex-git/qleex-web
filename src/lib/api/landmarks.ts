import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/** A single named landmark option (metro station or city district). */
export interface LandmarkOption {
  name: string
}

export type LandmarkType = 'METRO' | 'DISTRICT'

export const landmarksApi = {
  /**
   * Distinct, name-ordered landmark names for the given type. Moscow-only data
   * today — other cities return an empty list, which is the signal the UI uses
   * to hide the metro/district filter entirely.
   */
  options: (type: LandmarkType) =>
    api.get<ApiResponse<LandmarkOption[]>>('/public/landmarks', { params: { type } }),
}
