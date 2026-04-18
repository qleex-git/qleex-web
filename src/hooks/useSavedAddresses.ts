'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/axios'
import { trackSavedAddressCreated, trackSavedAddressDeleted } from '@/lib/location/analytics'
import type { PlaceLabel } from '@/lib/location/types'

export interface SavedAddressApi {
  id: string
  label: 'HOME' | 'WORK' | 'OTHER'
  title?: string | null
  address: string
  shortAddress?: string | null
  latitude: number
  longitude: number
  precisionLevel: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  accessNotes?: Record<string, string | null> | null
  /** Server-stored landmark ("Рядом с м. Тверская") — Phase 1 column. */
  landmark?: string | null
  /** Geocoder self-reported confidence 0..1 — drives LOW_CONFIDENCE badge. */
  confidence?: number | null
  createdAt: string
  updatedAt: string
}

export interface UpsertSavedAddressInput {
  label: SavedAddressApi['label']
  title?: string
  address: string
  shortAddress?: string
  latitude: number
  longitude: number
  precisionLevel?: SavedAddressApi['precisionLevel']
  // Backend enum values (Kotlin `GeoSource.kt`: MANUAL | BROWSER | GEOCODER | IMPORT).
  // Frontend picker emits a wider set (DADATA, GEOCODER_REVERSE, …); see
  // `normalizeSource()` for the front→back mapping used on write.
  geoSource?: 'MANUAL' | 'BROWSER' | 'GEOCODER' | 'IMPORT'
  accessNotes?: Record<string, string>
  landmark?: string
  confidence?: number
}

const QUERY_KEY = ['saved-addresses'] as const

export function useSavedAddresses() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<SavedAddressApi[]> => {
      const res = await api.get('/api/v1/app/me/addresses')
      return res.data?.data ?? []
    },
    staleTime: 60_000,
  })
}

export function useCreateSavedAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpsertSavedAddressInput): Promise<SavedAddressApi> => {
      const res = await api.post('/api/v1/app/me/addresses', input)
      return res.data.data
    },
    onSuccess: (created) => {
      trackSavedAddressCreated({ label: created.label as PlaceLabel })
      qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useUpdateSavedAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string
      input: UpsertSavedAddressInput
    }): Promise<SavedAddressApi> => {
      const res = await api.put(`/api/v1/app/me/addresses/${id}`, input)
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useDeleteSavedAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, label }: { id: string; label: SavedAddressApi['label'] }) => {
      await api.delete(`/api/v1/app/me/addresses/${id}`)
      return label
    },
    onSuccess: (label) => {
      trackSavedAddressDeleted({ label: label as PlaceLabel })
      qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}
