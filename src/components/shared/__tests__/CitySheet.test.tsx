import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { CityPicker } from '../CitySheet'
import { FALLBACK_CITIES, useCityStore } from '@/stores/city'

// Fixture: distinct test cities. After FALLBACK_CITIES expansion (top-25 RU
// for geo-detection), Krasnodar joined the list — dedup-by-id prevents
// duplicate testIds when this test composes its own list.
const testCities = [
  ...FALLBACK_CITIES,
  { id: 'krasnodar', name: 'Краснодар', slug: 'krasnodar', timezone: 'Europe/Moscow' },
].filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
const ekb = testCities.find((c) => c.id === 'ekaterinburg')!

function renderPicker(overrides: Partial<Omit<React.ComponentProps<typeof CityPicker>, 'children'>> = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    selected: ekb,
    onSelect: vi.fn(),
    cities: testCities,
    ...overrides,
  }
  render(
    <CityPicker {...props}>
      <button>trigger</button>
    </CityPicker>,
  )
  return props
}

describe('CityPicker', () => {
  it('renders search input when open', () => {
    renderPicker()
    expect(screen.getByTestId('city-search-input')).toBeInTheDocument()
  })

  it('renders all available cities', () => {
    renderPicker()
    for (const city of testCities) {
      expect(screen.getByTestId(`city-option-${city.id}`)).toBeInTheDocument()
    }
  })

  it('filters cities by search query', async () => {
    const user = userEvent.setup()
    renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'Екат')
    expect(screen.getByTestId('city-option-ekaterinburg')).toBeInTheDocument()
  })

  it('filters out non-matching cities', async () => {
    const user = userEvent.setup()
    renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'Красно')
    expect(screen.getByTestId('city-option-krasnodar')).toBeInTheDocument()
    expect(screen.queryByTestId('city-option-spb')).not.toBeInTheDocument()
  })

  it('shows empty state when no match', async () => {
    const user = userEvent.setup()
    renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'Несуществующий')
    expect(screen.getByTestId('city-empty-state')).toBeInTheDocument()
    expect(screen.getByText('Город не найден')).toBeInTheDocument()
  })

  it('highlights selected city with Check icon', () => {
    renderPicker({ selected: ekb })
    const option = screen.getByTestId('city-option-ekaterinburg')
    expect(option.className).toContain('bg-primary')
    expect(option.className).toContain('text-white')
  })

  it('calls onSelect and onOpenChange when city clicked', async () => {
    const user = userEvent.setup()
    const props = renderPicker()

    await user.click(screen.getByTestId('city-option-ekaterinburg'))
    expect(props.onSelect).toHaveBeenCalledWith(ekb)
    expect(props.onOpenChange).toHaveBeenCalledWith(false)
  })

  it('clears search after selecting a city', async () => {
    const user = userEvent.setup()
    const props = renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'Красно')
    expect(screen.queryByTestId('city-option-spb')).not.toBeInTheDocument()

    await user.click(screen.getByTestId('city-option-krasnodar'))
    expect(props.onSelect).toHaveBeenCalled()
  })

  it('search is case-insensitive', async () => {
    const user = userEvent.setup()
    renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'екатеринбург')
    expect(screen.getByTestId('city-option-ekaterinburg')).toBeInTheDocument()
  })
})

describe('CityPicker — recent cities', () => {
  beforeEach(() => {
    useCityStore.setState({ recentCityIds: [] })
  })

  it('renders "Недавние" section with recent cities when present', () => {
    useCityStore.setState({ recentCityIds: ['moscow', 'spb'] })
    renderPicker() // selected = ekb
    expect(screen.getByText('Недавние')).toBeInTheDocument()
    expect(screen.getByTestId('recent-city-moscow')).toBeInTheDocument()
    expect(screen.getByTestId('recent-city-spb')).toBeInTheDocument()
  })

  it('excludes the currently-selected city from recents', () => {
    useCityStore.setState({ recentCityIds: ['ekaterinburg', 'moscow'] })
    renderPicker() // selected = ekb
    expect(screen.queryByTestId('recent-city-ekaterinburg')).not.toBeInTheDocument()
    expect(screen.getByTestId('recent-city-moscow')).toBeInTheDocument()
  })

  it('hides the recents section when there are no recent cities', () => {
    renderPicker()
    expect(screen.queryByText('Недавние')).not.toBeInTheDocument()
  })

  it('hides the recents section while searching', async () => {
    const user = userEvent.setup()
    useCityStore.setState({ recentCityIds: ['moscow', 'spb'] })
    renderPicker()

    expect(screen.getByText('Недавние')).toBeInTheDocument()
    await user.type(screen.getByTestId('city-search-input'), 'Красно')
    expect(screen.queryByText('Недавние')).not.toBeInTheDocument()
    expect(screen.queryByTestId('recent-city-moscow')).not.toBeInTheDocument()
  })

  it('selecting a recent city calls onSelect', async () => {
    const user = userEvent.setup()
    useCityStore.setState({ recentCityIds: ['moscow'] })
    const props = renderPicker()

    await user.click(screen.getByTestId('recent-city-moscow'))
    expect(props.onSelect).toHaveBeenCalled()
    expect(props.onOpenChange).toHaveBeenCalledWith(false)
  })
})
