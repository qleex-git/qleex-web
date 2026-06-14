'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/stores/auth'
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
  /** Canonical DaData/ГАР ids — stable de-dup key. */
  fiasId?: string | null
  kladrId?: string | null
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
  fiasId?: string
  kladrId?: string
  confidence?: number
}

const QUERY_KEY = ['saved-addresses'] as const

export function useSavedAddresses() {
  // Gate on Zustand persist rehydration AND authenticated state.
  // Without this, on a fresh page load (post-login redirect, hard refresh)
  // the query fires before the auth store rehydrates from localStorage —
  // the request goes out without a Bearer header, gets 401, and triggers
  // a single-flight refresh. Two simultaneous mounts (e.g. NearbySection
  // + the address picker) doubled the burst into 2× 401 + 2× /api/auth/refresh.
  const hydrated = useAuthStore((s) => s.hydrated)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<SavedAddressApi[]> => {
      const res = await api.get('/app/me/addresses')
      return res.data?.data ?? []
    },
    enabled: hydrated && isAuthenticated,
    staleTime: 60_000,
  })
}

export function useCreateSavedAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpsertSavedAddressInput): Promise<SavedAddressApi> => {
      const res = await api.post('/app/me/addresses', input)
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
      const res = await api.put(`/app/me/addresses/${id}`, input)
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
      await api.delete(`/app/me/addresses/${id}`)
      return label
    },
    onSuccess: (label) => {
      trackSavedAddressDeleted({ label: label as PlaceLabel })
      qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}
