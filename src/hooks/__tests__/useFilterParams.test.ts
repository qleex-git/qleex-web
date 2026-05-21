import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { stringCodec, numberCodec, enumCodec } from '../useFilterParams'

// --- Mock next/navigation ---
let mockSearchParams = new URLSearchParams()
const mockReplace = vi.fn()

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ replace: mockReplace, push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/admin/bookings',
}))

// Import after mocks
import { useFilterParams } from '../useFilterParams'

const defaultConfig = {
  codecs: {
    status: enumCodec(['all', 'PENDING', 'CONFIRMED'] as const, 'all'),
    q: stringCodec(''),
    page: numberCodec(0),
  },
  debounceKeys: ['q' as const],
  debounceMs: 100,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  mockSearchParams = new URLSearchParams()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useFilterParams', () => {
  it('parses empty URL → all codec defaults', () => {
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    expect(result.current.filters.status).toBe('all')
    expect(result.current.filters.q).toBe('')
    expect(result.current.filters.page).toBe(0)
  })

  it('parses pre-set URL params via codecs', () => {
    mockSearchParams = new URLSearchParams('status=PENDING&q=anna&page=2')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    expect(result.current.filters.status).toBe('PENDING')
    expect(result.current.filters.q).toBe('anna')
    expect(result.current.filters.page).toBe(2)
  })

  it('parses numeric param correctly', () => {
    mockSearchParams = new URLSearchParams('page=5')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    expect(result.current.filters.page).toBe(5)
  })

  it('invalid enum value → fallback to default', () => {
    mockSearchParams = new URLSearchParams('status=INVALID')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    expect(result.current.filters.status).toBe('all')
  })

  it('setFilter discrete → URL updated immediately via replace', () => {
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.setFilter('status', 'PENDING'))
    expect(mockReplace).toHaveBeenCalledTimes(1)
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining('status=PENDING'),
      expect.anything(),
    )
  })

  it('setFilter text → debounced, then replace', () => {
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.setFilter('q', 'test'))
    // Not called yet (debounced)
    expect(mockReplace).not.toHaveBeenCalled()
    // Advance timer
    act(() => vi.advanceTimersByTime(150))
    expect(mockReplace).toHaveBeenCalledTimes(1)
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining('q=test'),
      expect.anything(),
    )
  })

  it('default values removed from URL (clean URLs)', () => {
    mockSearchParams = new URLSearchParams('status=PENDING')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.setFilter('status', 'all'))
    // 'all' is default → should NOT be in URL
    const url = mockReplace.mock.calls[0]![0] as string
    expect(url).not.toContain('status=')
  })

  it('reset page on non-page filter change', () => {
    mockSearchParams = new URLSearchParams('page=3&status=PENDING')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.setFilter('status', 'CONFIRMED'))
    const url = mockReplace.mock.calls[0]![0] as string
    expect(url).not.toContain('page=')
    expect(url).toContain('status=CONFIRMED')
  })

  it('page change does NOT reset page', () => {
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.setFilter('page', 2))
    const url = mockReplace.mock.calls[0]![0] as string
    expect(url).toContain('page=2')
  })

  it('preserves unrelated params (e.g. ?selected=abc)', () => {
    mockSearchParams = new URLSearchParams('selected=abc-123')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.setFilter('status', 'PENDING'))
    const url = mockReplace.mock.calls[0]![0] as string
    expect(url).toContain('selected=abc-123')
    expect(url).toContain('status=PENDING')
  })

  it('resetFilters removes all filter params', () => {
    mockSearchParams = new URLSearchParams('status=PENDING&q=anna&page=2&selected=abc')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    act(() => result.current.resetFilters())
    const url = mockReplace.mock.calls[0]![0] as string
    expect(url).not.toContain('status=')
    expect(url).not.toContain('q=')
    expect(url).not.toContain('page=')
    // Unrelated param preserved
    expect(url).toContain('selected=abc')
  })

  it('activeCount = count of non-default non-page values', () => {
    mockSearchParams = new URLSearchParams('status=PENDING&q=anna&page=2')
    const { result } = renderHook(() => useFilterParams(defaultConfig))
    // status=PENDING (non-default) + q=anna (non-default) = 2. page excluded.
    expect(result.current.activeCount).toBe(2)
  })
})
