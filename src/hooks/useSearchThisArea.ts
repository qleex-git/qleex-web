'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { BBox } from '@/lib/location/types'
import { trackMapSearchThisAreaClicked } from '@/lib/location/analytics'

/**
 * State machine for the "Искать в этой области" banner, Yandex-style.
 *
 * Inputs
 * ------
 * `initialBbox`  — the viewport used for the first fetch (the parent
 *                  owns React Query and already has the data).
 * `onSearch`     — callback that re-runs the search with a new bbox.
 *                  Must set isLoading back to false on settle.
 *
 * Outputs
 * -------
 * `bannerVisible`   — show the pill when the viewport has drifted
 *                     enough since the last fetch (>= 20% of the bbox
 *                     diagonal in either axis).
 * `onViewportChange` — call from map's `onMoveEnd` with the current
 *                     visible bbox. Debounces 300 ms post-animation so
 *                     rapid flicks don't re-render the banner
 *                     continuously.
 * `onSearch`         — the parent's passed-in fn, wrapped to track the
 *                     `map_search_this_area_clicked` analytics event
 *                     and reset the banner to hidden.
 */
export function useSearchThisArea(params: {
  initialBbox: BBox | null
  onSearch: (bbox: BBox) => void
}) {
  const { initialBbox, onSearch } = params

  const [committedBbox, setCommittedBbox] = useState<BBox | null>(initialBbox)
  const [pendingBbox, setPendingBbox] = useState<BBox | null>(null)
  const debounceRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
  }, [])

  const onViewportChange = useCallback((bbox: BBox) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => {
      setPendingBbox(bbox)
    }, 300)
  }, [])

  const bannerVisible =
    committedBbox != null && pendingBbox != null && hasDriftedEnough(committedBbox, pendingBbox)

  const handleSearch = useCallback(() => {
    if (!pendingBbox) return
    trackMapSearchThisAreaClicked({ bbox: pendingBbox })
    setCommittedBbox(pendingBbox)
    setPendingBbox(null)
    onSearch(pendingBbox)
  }, [pendingBbox, onSearch])

  // External reset: when the parent re-fetches on its own (e.g. filters
  // changed), snap committed back to the new initial so the banner
  // doesn't immediately reappear.
  useEffect(() => {
    if (initialBbox) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- parent-driven bbox reset
      setCommittedBbox(initialBbox)
       
      setPendingBbox(null)
    }
  }, [initialBbox?.minLat, initialBbox?.minLng, initialBbox?.maxLat, initialBbox?.maxLng]) // eslint-disable-line react-hooks/exhaustive-deps

  return { bannerVisible, onViewportChange, handleSearch, committedBbox }
}

/**
 * True when `next` is shifted by ≥20% of `current`'s diagonal OR
 * shrunk/expanded by ≥25% on either axis. Tuned so a small pan stays
 * silent but a deliberate move or a zoom in/out shows the banner.
 */
function hasDriftedEnough(current: BBox, next: BBox): boolean {
  const latSpan = current.maxLat - current.minLat
  const lngSpan = current.maxLng - current.minLng
  const dx = Math.max(
    Math.abs(next.minLng - current.minLng),
    Math.abs(next.maxLng - current.maxLng),
  )
  const dy = Math.max(
    Math.abs(next.minLat - current.minLat),
    Math.abs(next.maxLat - current.maxLat),
  )
  const panMoved = dx > 0.2 * lngSpan || dy > 0.2 * latSpan

  const nextLatSpan = next.maxLat - next.minLat
  const nextLngSpan = next.maxLng - next.minLng
  const zoomChanged =
    Math.abs(nextLatSpan - latSpan) > 0.25 * latSpan ||
    Math.abs(nextLngSpan - lngSpan) > 0.25 * lngSpan

  return panMoved || zoomChanged
}
