'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/stores/auth'
import type { LatLng } from './types'

export interface BuildingEntrance {
  lat: number
  lng: number
  /** Entrance number/label if OSM has one (often absent). */
  ref?: string
}

/** Fetch OSM building entrances near a point via the BFF. Always resolves
 *  (best-effort) — returns [] on any failure. */
export async function fetchBuildingEntrances(point: LatLng, signal?: AbortSignal): Promise<BuildingEntrance[]> {
  const token = useAuthStore.getState().accessToken
  if (!token) return []
  try {
    const res = await fetch('/api/overpass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ lat: point.lat, lng: point.lng }),
      signal,
    })
    if (!res.ok) return []
    const json = (await res.json()) as { entrances?: BuildingEntrance[] }
    return Array.isArray(json.entrances) ? json.entrances : []
  } catch {
    return []
  }
}

/**
 * Debounced building-entrance lookup for a resolved house point. Disabled →
 * always []. Coordinates rounded to ~11m so panning within a building doesn't
 * refetch. Latest-wins via AbortController. Purely additive: when OSM has no
 * entrances (common outside big cities) the result is [] and the UI shows nothing.
 */
export function useBuildingEntrances(point: LatLng | null, enabled: boolean): BuildingEntrance[] {
  const [entrances, setEntrances] = useState<BuildingEntrance[]>([])
  const key = enabled && point ? `${point.lat.toFixed(4)},${point.lng.toFixed(4)}` : null
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    abortRef.current?.abort()
    if (!key || !point) {
      setEntrances([])
      return
    }
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const t = setTimeout(() => {
      fetchBuildingEntrances(point, ctrl.signal).then((res) => {
        if (!ctrl.signal.aborted) setEntrances(res)
      })
    }, 400)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
    // Re-run only when the rounded key flips (not on every pan frame).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return entrances
}
