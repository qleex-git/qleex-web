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
import { useCatalogFilters, parseFiltersFromParams, parseTimesOfDay } from '../useCatalogFilters'

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams()
})

describe('useCatalogFilters — query / URL sync', () => {
  it('initialises query from the q param on mount', () => {
    mockSearchParams = new URLSearchParams('q=маникюр')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    expect(result.current.query).toBe('маникюр')
  })

  it('adopts a q param that changes externally (e.g. TopBar push while mounted)', () => {
    const { result, rerender } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    expect(result.current.query).toBe('')

    // Simulate router.push('/masters?q=foo') landing while the catalog is mounted
    act(() => {
      mockSearchParams = new URLSearchParams('q=foo')
    })
    rerender()

    expect(result.current.query).toBe('foo')
  })

  it('does NOT clobber in-page typing when the URL has not caught up yet', () => {
    const { result, rerender } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))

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
    const { result, rerender } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    expect(result.current.query).toBe('foo')

    act(() => {
      mockSearchParams = new URLSearchParams()
    })
    rerender()

    expect(result.current.query).toBe('')
  })
})

describe('useCatalogFilters — city is URL-driven', () => {
  it('resolves the ?city= slug to the backend city NAME', () => {
    mockSearchParams = new URLSearchParams('city=ekaterinburg')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    // resolveCityName('ekaterinburg') === 'Екатеринбург'
    expect(result.current.cityName).toBe('Екатеринбург')
    expect(result.current.masterFilters.city).toBe('Екатеринбург')
  })

  it('falls back to the store city when the URL has no ?city=', () => {
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Казань' }))
    expect(result.current.cityName).toBe('Казань')
  })

  it('handleCityChange writes the slug to the URL', () => {
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    act(() => result.current.handleCityChange('spb'))
    expect(mockReplace).toHaveBeenCalledWith('?city=spb', { scroll: false })
  })

  it('handleFilterReset keeps the city but clears everything else', () => {
    mockSearchParams = new URLSearchParams('city=spb&q=Анна&category=NAILS&sort=RATING')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    act(() => result.current.handleFilterReset())
    expect(mockReplace).toHaveBeenCalledWith('?city=spb', { scroll: false })
    expect(result.current.query).toBe('')
  })

  it('handleFilterReset with no city resets to a bare URL', () => {
    mockSearchParams = new URLSearchParams('q=Анна&category=NAILS')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    act(() => result.current.handleFilterReset())
    expect(mockReplace).toHaveBeenCalledWith('?', { scroll: false })
  })
})

describe('useCatalogFilters — selecting a category clears the overlapping text search', () => {
  it('handleCategoryChange(cat) drops q and resets the search box', () => {
    mockSearchParams = new URLSearchParams('q=Маникюр')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    expect(result.current.query).toBe('Маникюр')

    act(() => result.current.handleCategoryChange('NAILS'))

    // q removed, category set — order-independent assertion on the URL
    const url = mockReplace.mock.calls.at(-1)?.[0] as string
    const params = new URLSearchParams(url.replace(/^\?/, ''))
    expect(params.get('category')).toBe('NAILS')
    expect(params.get('q')).toBeNull()
    expect(result.current.query).toBe('')
  })

  it('clearing the category (undefined) keeps any existing q', () => {
    mockSearchParams = new URLSearchParams('q=Анна&category=NAILS')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))

    act(() => result.current.handleCategoryChange(undefined))

    const url = mockReplace.mock.calls.at(-1)?.[0] as string
    const params = new URLSearchParams(url.replace(/^\?/, ''))
    expect(params.get('category')).toBeNull()
    expect(params.get('q')).toBe('Анна')
  })

  it('selecting a category via the filter sheet also drops q', () => {
    mockSearchParams = new URLSearchParams('q=Маникюр')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))

    act(() => result.current.handleFilterChange({ category: 'HAIR' }))

    const url = mockReplace.mock.calls.at(-1)?.[0] as string
    const params = new URLSearchParams(url.replace(/^\?/, ''))
    expect(params.get('category')).toBe('HAIR')
    expect(params.get('q')).toBeNull()
  })
})

describe('useCatalogFilters — availability (date + time-of-day)', () => {
  it('parseTimesOfDay keeps valid tokens in canonical order and drops junk', () => {
    expect(parseTimesOfDay('evening,morning')).toEqual(['morning', 'evening'])
    expect(parseTimesOfDay('MORNING, lunch')).toEqual(['morning'])
    expect(parseTimesOfDay(null)).toEqual([])
  })

  it('parses date + tod URL params into filters', () => {
    const f = parseFiltersFromParams(new URLSearchParams('date=2026-06-20&tod=morning,evening'))
    expect(f.availableDate).toBe('2026-06-20')
    expect(f.timesOfDay).toEqual(['morning', 'evening'])
  })

  it('exposes availableDate + timesOfDay on masterFilters', () => {
    mockSearchParams = new URLSearchParams('date=2026-06-20&tod=evening')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    expect(result.current.masterFilters.availableDate).toBe('2026-06-20')
    expect(result.current.masterFilters.timesOfDay).toEqual(['evening'])
  })

  it('handleDateChange writes the date param', () => {
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    act(() => result.current.handleDateChange('2026-06-21'))
    const params = new URLSearchParams((mockReplace.mock.calls.at(-1)?.[0] as string).replace(/^\?/, ''))
    expect(params.get('date')).toBe('2026-06-21')
  })

  it('clearing the date also drops tod and the EARLIEST_AVAILABLE sort', () => {
    mockSearchParams = new URLSearchParams('date=2026-06-20&tod=evening&sort=EARLIEST_AVAILABLE')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    act(() => result.current.handleDateChange(undefined))
    const params = new URLSearchParams((mockReplace.mock.calls.at(-1)?.[0] as string).replace(/^\?/, ''))
    expect(params.get('date')).toBeNull()
    expect(params.get('tod')).toBeNull()
    expect(params.get('sort')).toBeNull()
  })

  it('handleTimesOfDayChange writes an ordered csv', () => {
    mockSearchParams = new URLSearchParams('date=2026-06-20')
    const { result } = renderHook(() => useCatalogFilters({ fallbackCityName: 'Москва' }))
    act(() => result.current.handleTimesOfDayChange(['evening', 'morning']))
    const params = new URLSearchParams((mockReplace.mock.calls.at(-1)?.[0] as string).replace(/^\?/, ''))
    expect(params.get('tod')).toBe('morning,evening')
  })
})
