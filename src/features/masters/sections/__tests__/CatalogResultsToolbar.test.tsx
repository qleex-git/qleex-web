import { type ComponentProps } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CatalogResultsToolbar } from '../CatalogResultsToolbar'

type ToolbarProps = ComponentProps<typeof CatalogResultsToolbar>
type ToolbarFilters = ToolbarProps['filters']

/**
 * A light fake of the useCatalogFilters surface the toolbar consumes. Handlers
 * are returned as spies so tests can assert a chip clears EXACTLY its own setter
 * and that the sort control routes through the shared state (no forked model).
 * Typed against the component's own prop so no `any`/cast is needed.
 */
function makeFilters(
  urlOver: Partial<ToolbarFilters['urlFilters']> = {},
  hasActiveFilters = false,
) {
  const spies = {
    handleFilterChange: vi.fn(),
    handleCategoryChange: vi.fn(),
    handleDateChange: vi.fn(),
    handleTimesOfDayChange: vi.fn(),
    handleFilterReset: vi.fn(),
    updateUrl: vi.fn(),
  }
  const filters: ToolbarFilters = {
    urlFilters: { sort: 'DEFAULT', timesOfDay: [], ...urlOver },
    hasActiveFilters,
    ...spies,
  }
  return { filters, ...spies }
}

function renderToolbar(opts: {
  count?: number
  filters?: ToolbarFilters
  hasGeo?: boolean
  availabilityEnabled?: boolean
  onNearbyClear?: () => void
} = {}) {
  return render(
    <CatalogResultsToolbar
      count={opts.count ?? 0}
      filters={opts.filters ?? makeFilters().filters}
      hasGeo={opts.hasGeo ?? false}
      onNearbyClear={opts.onNearbyClear ?? vi.fn()}
      availabilityEnabled={opts.availabilityEnabled ?? false}
    />,
  )
}

describe('CatalogResultsToolbar — results count', () => {
  it.each([
    [1, '1 мастер'],
    [2, '2 мастера'],
    [5, '5 мастеров'],
    [11, '11 мастеров'],
    [21, '21 мастер'],
    [22, '22 мастера'],
    [0, '0 мастеров'],
  ])('pluralises %i as "%s"', (count, expected) => {
    const { container, unmount } = renderToolbar({ count })
    const p = container.querySelector('p[aria-live="polite"]')
    expect(p?.textContent).toBe(expected)
    unmount()
  })
})

describe('CatalogResultsToolbar — sort control', () => {
  it('keeps the active sort selectable when its option is conditional (hand-typed URL)', () => {
    // ?sort=DISTANCE on a device without geo: DISTANCE would normally be excluded
    // from the options, leaving the controlled <select> silently mislabelled.
    const { filters } = makeFilters({ sort: 'DISTANCE' })
    const { container, unmount } = renderToolbar({ filters, hasGeo: false })
    const select = container.querySelector('select[aria-label="Сортировка"]') as HTMLSelectElement
    expect(select.value).toBe('DISTANCE')
    expect(Array.from(select.options).some((o) => o.value === 'DISTANCE')).toBe(true)
    unmount()
  })

  it('routes the visible sort through handleFilterChange (shared state, not forked)', async () => {
    const user = userEvent.setup()
    const { filters, handleFilterChange } = makeFilters()
    renderToolbar({ filters })
    await user.selectOptions(screen.getByLabelText('Сортировка'), 'RATING')
    expect(handleFilterChange).toHaveBeenCalledWith({ sort: 'RATING' })
  })
})

describe('CatalogResultsToolbar — active-filter chips', () => {
  it('category chip ✕ calls ONLY handleCategoryChange(undefined)', async () => {
    const user = userEvent.setup()
    const { filters, handleCategoryChange, handleFilterChange, updateUrl } = makeFilters(
      { category: 'HAIRCUTS' },
      true,
    )
    renderToolbar({ count: 3, filters })
    await user.click(screen.getByRole('button', { name: /^Убрать фильтр/ }))
    expect(handleCategoryChange).toHaveBeenCalledWith(undefined)
    expect(handleCategoryChange).toHaveBeenCalledTimes(1)
    expect(handleFilterChange).not.toHaveBeenCalled()
    expect(updateUrl).not.toHaveBeenCalled()
  })

  it('price chip ✕ clears BOTH priceMin and priceMax via handleFilterChange', async () => {
    const user = userEvent.setup()
    const { filters, handleFilterChange, handleCategoryChange } = makeFilters(
      { priceMin: 1000, priceMax: 5000 },
      true,
    )
    renderToolbar({ count: 3, filters })
    await user.click(screen.getByRole('button', { name: /^Убрать фильтр/ }))
    expect(handleFilterChange).toHaveBeenCalledWith({ priceMin: undefined, priceMax: undefined })
    expect(handleCategoryChange).not.toHaveBeenCalled()
  })

  it('metro chip ✕ clears the metro param via updateUrl only', async () => {
    const user = userEvent.setup()
    const { filters, updateUrl, handleFilterChange } = makeFilters({ metro: 'Арбатская' }, true)
    renderToolbar({ count: 3, filters })
    await user.click(screen.getByRole('button', { name: /^Убрать фильтр/ }))
    expect(updateUrl).toHaveBeenCalledWith({ metro: undefined })
    expect(handleFilterChange).not.toHaveBeenCalled()
  })

  it('nearby chip ✕ invokes onNearbyClear (restores prior sort)', async () => {
    const user = userEvent.setup()
    const onNearbyClear = vi.fn()
    const { filters } = makeFilters({ latitude: 55.75, radiusKm: 10 }, true)
    renderToolbar({ count: 3, hasGeo: true, onNearbyClear, filters })
    await user.click(screen.getByRole('button', { name: /^Убрать фильтр/ }))
    expect(onNearbyClear).toHaveBeenCalledTimes(1)
  })

  it('the reset affordance appears only when filters are active', () => {
    const { unmount } = renderToolbar({ count: 5, filters: makeFilters().filters })
    expect(screen.queryByRole('button', { name: 'Сбросить' })).toBeNull()
    unmount()
    renderToolbar({ count: 5, filters: makeFilters({}, true).filters })
    expect(screen.getByRole('button', { name: 'Сбросить' })).toBeInTheDocument()
  })
})

describe('CatalogResultsToolbar — quick availability toggles', () => {
  it('«Сегодня» toggles the availableToday flag when slot-accuracy is OFF', async () => {
    const user = userEvent.setup()
    const { filters, handleFilterChange, handleDateChange } = makeFilters()
    renderToolbar({ filters, availabilityEnabled: false })
    await user.click(screen.getByRole('button', { name: 'Сегодня' }))
    expect(handleFilterChange).toHaveBeenCalledWith({ availableToday: true })
    expect(handleDateChange).not.toHaveBeenCalled()
  })

  it('«Сегодня» sets today\'s date when slot-accuracy is ON, and «Завтра» is offered', async () => {
    const user = userEvent.setup()
    const { filters, handleDateChange } = makeFilters()
    renderToolbar({ filters, availabilityEnabled: true })
    expect(screen.getByRole('button', { name: 'Завтра' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Сегодня' }))
    expect(handleDateChange).toHaveBeenCalledTimes(1)
    expect(handleDateChange.mock.calls[0]?.[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('«Завтра» is hidden when slot-accuracy is OFF (no backing date state)', () => {
    renderToolbar({ availabilityEnabled: false })
    expect(screen.queryByRole('button', { name: 'Завтра' })).toBeNull()
  })
})
