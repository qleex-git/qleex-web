import { useEffect, useMemo, useRef, useCallback } from 'react'
import { useWindowVirtualizer, type VirtualItem } from '@tanstack/react-virtual'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface VirtualizedGridOptions<T> {
  items: T[]
  estimatedRowHeight?: number
  gap?: number
  enabled?: boolean
}

interface VirtualizedGridResult<T> {
  active: boolean
  virtualRows: VirtualItem[]
  totalHeight: number
  getRowItems: (rowIndex: number) => T[]
  columnCount: number
  measureRef: (node: HTMLElement | null) => void
}

const SCROLL_KEY = 'masters-scroll'

export function useVirtualizedGrid<T>({
  items,
  estimatedRowHeight = 280,
  gap = 12,
  enabled = true,
}: VirtualizedGridOptions<T>): VirtualizedGridResult<T> {
  const isMd = useMediaQuery('(min-width: 768px)')
  const isLg = useMediaQuery('(min-width: 1024px)')
  const columnCount = isLg ? 3 : isMd ? 2 : 1

  // Check ?virtual=off debug flag
  const debugOff = useMemo(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('virtual') === 'off'
  }, [])

  const rowCount = Math.ceil(items.length / columnCount)

  // Smart threshold: total virtual height > 2.5x viewport
  const shouldActivate = useMemo(() => {
    if (!enabled || debugOff || items.length === 0) return false
    if (typeof window === 'undefined') return false
    const totalHeight = rowCount * (estimatedRowHeight + gap)
    return totalHeight > 2.5 * window.innerHeight
  }, [enabled, debugOff, items.length, rowCount, estimatedRowHeight, gap])

  const virtualizer = useWindowVirtualizer({
    count: shouldActivate ? rowCount : 0,
    estimateSize: () => estimatedRowHeight + gap,
    overscan: 3,
  })

  const getRowItems = useCallback(
    (rowIndex: number): T[] => {
      const start = rowIndex * columnCount
      return items.slice(start, start + columnCount)
    },
    [items, columnCount],
  )

  // Scroll restoration
  const savedRef = useRef(false)
  useEffect(() => {
    if (!shouldActivate) return
    const saved = sessionStorage.getItem(SCROLL_KEY)
    if (saved && !savedRef.current) {
      savedRef.current = true
      const y = parseInt(saved, 10)
      if (!isNaN(y)) window.scrollTo(0, y)
    }
    return () => {
      sessionStorage.setItem(SCROLL_KEY, String(window.scrollY))
    }
  }, [shouldActivate])

  return {
    active: shouldActivate,
    virtualRows: shouldActivate ? virtualizer.getVirtualItems() : [],
    totalHeight: shouldActivate ? virtualizer.getTotalSize() : 0,
    getRowItems,
    columnCount,
    measureRef: virtualizer.measureElement,
  }
}
