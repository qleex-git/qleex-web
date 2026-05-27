import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// --- Mock next/navigation ---
let mockSearchParams = new URLSearchParams()
const mockReplace = vi.fn()
const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ replace: mockReplace, push: mockPush, back: vi.fn() }),
  usePathname: () => '/masters',
}))

// Import after mocks
import { useCatalogFilters } from '../useCatalogFilters'

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams()
})

describe('useCatalogFilters — query / URL sync', () => {
  it('initialises query from the q param on mount', () => {
    mockSearchParams = new URLSearchParams('q=маникюр')
    const { result } = renderHook(() => useCatalogFilters({ cityName: 'Москва' }))
    expect(result.current.query).toBe('маникюр')
  })

  it('adopts a q param that changes externally (e.g. TopBar push while mounted)', () => {
    const { result, rerender } = renderHook(() => useCatalogFilters({ cityName: 'Москва' }))
    expect(result.current.query).toBe('')

    // Simulate router.push('/masters?q=foo') landing while the catalog is mounted
    act(() => {
      mockSearchParams = new URLSearchParams('q=foo')
    })
    rerender()

    expect(result.current.query).toBe('foo')
  })

  it('does NOT clobber in-page typing when the URL has not caught up yet', () => {
    const { result, rerender } = renderHook(() => useCatalogFilters({ cityName: 'Москва' }))

    act(() => {
      result.current.setQuery('manual')
    })
    expect(result.current.query).toBe('manual')

    // URL is still empty (hero updates the URL only on explicit submit) — a
    // re-render must not reset the user's in-progress query back to ''.
    rerender()
    expect(result.current.query).toBe('manual')
  })

  it('adopts an externally cleared q (browser back / reset)', () => {
    mockSearchParams = new URLSearchParams('q=foo')
    const { result, rerender } = renderHook(() => useCatalogFilters({ cityName: 'Москва' }))
    expect(result.current.query).toBe('foo')

    act(() => {
      mockSearchParams = new URLSearchParams()
    })
    rerender()

    expect(result.current.query).toBe('')
  })
})
