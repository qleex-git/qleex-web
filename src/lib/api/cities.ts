import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

export interface CityDto {
  id: string
  name: string
  slug: string
  timezone: string
  region?: string | null
  isPopular: boolean
  activeMasterCount: number
  availability: 'SUPPORTED_WITH_SUPPLY' | 'SUPPORTED_NO_SUPPLY'
}

export const citiesApi = {
  list: () => api.get<ApiResponse<CityDto[]>>('/public/cities'),
}
