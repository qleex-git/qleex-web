import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useVirtualizedGrid } from '../useVirtualizedGrid'

// Control breakpoints
let mockIsMd = false
let mockIsLg = false
vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: (q: string) => {
    if (q === '(min-width: 1024px)') return mockIsLg
    if (q === '(min-width: 768px)') return mockIsMd
    return false
  },
}))

// Mock @tanstack/react-virtual
const mockMeasureElement = vi.fn()
vi.mock('@tanstack/react-virtual', () => ({
  useWindowVirtualizer: (opts: { count: number; estimateSize: () => number }) => ({
    getVirtualItems: () =>
      Array.from({ length: opts.count }, (_, i) => ({
        index: i,
        start: i * opts.estimateSize(),
        size: opts.estimateSize(),
        end: (i + 1) * opts.estimateSize(),
        key: i,
      })),
    getTotalSize: () => opts.count * opts.estimateSize(),
    measureElement: mockMeasureElement,
  }),
}))

const makeItems = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }))

describe('useVirtualizedGrid', () => {
  beforeEach(() => {
    mockIsMd = false
    mockIsLg = false
    Object.defineProperty(window, 'innerHeight', { value: 800, writable: true })
    sessionStorage.clear()
    // Reset URL
    Object.defineProperty(window, 'location', {
      value: { ...window.location, search: '' },
      writable: true,
      configurable: true,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('active: false when items below threshold', () => {
    // 5 items * 280px / 1 col = 1400px < 2.5 * 800 = 2000
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items: makeItems(5) }),
    )
    expect(result.current.active).toBe(false)
  })

  it('active: true when exceeds threshold', () => {
    // 20 items * (280+12) / 1 col = 5840px > 2.5 * 800 = 2000
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items: makeItems(20) }),
    )
    expect(result.current.active).toBe(true)
  })

  it('correct row count for 1 column layout', () => {
    mockIsMd = false
    mockIsLg = false
    const items = makeItems(20)
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items }),
    )
    expect(result.current.columnCount).toBe(1)
    expect(result.current.virtualRows).toHaveLength(20)
  })

  it('correct row count for 2 column layout', () => {
    mockIsMd = true
    mockIsLg = false
    const items = makeItems(20)
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items }),
    )
    expect(result.current.columnCount).toBe(2)
    expect(result.current.virtualRows).toHaveLength(10)
  })

  it('correct row count for 3 column layout', () => {
    mockIsMd = true
    mockIsLg = true
    const items = makeItems(21)
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items }),
    )
    expect(result.current.columnCount).toBe(3)
    expect(result.current.virtualRows).toHaveLength(7)
  })

  it('getRowItems returns correct slice', () => {
    const items = makeItems(10)
    mockIsMd = true // 2 cols
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items }),
    )
    const row0 = result.current.getRowItems(0)
    expect(row0).toEqual([{ id: '0' }, { id: '1' }])
    const row4 = result.current.getRowItems(4)
    expect(row4).toEqual([{ id: '8' }, { id: '9' }])
  })

  it('empty items: active: false', () => {
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items: [] }),
    )
    expect(result.current.active).toBe(false)
    expect(result.current.virtualRows).toHaveLength(0)
  })

  it('debug flag ?virtual=off forces active: false', () => {
    Object.defineProperty(window, 'location', {
      value: { ...window.location, search: '?virtual=off' },
      writable: true,
      configurable: true,
    })
    const { result } = renderHook(() =>
      useVirtualizedGrid({ items: makeItems(100) }),
    )
    expect(result.current.active).toBe(false)
  })
})
