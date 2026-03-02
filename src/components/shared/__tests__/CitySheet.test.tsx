import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { CityPicker } from '../CitySheet'
import { CITIES } from '@/stores/city'

const ekb = CITIES.find((c) => c.id === 'ekaterinburg')!

function renderPicker(overrides: Partial<Omit<React.ComponentProps<typeof CityPicker>, 'children'>> = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    selected: ekb,
    onSelect: vi.fn(),
    ...overrides,
  }
  render(
    <CityPicker {...props}>
      <button>trigger</button>
    </CityPicker>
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
    for (const city of CITIES) {
      expect(screen.getByTestId(`city-option-${city.id}`)).toBeInTheDocument()
    }
  })

  it('filters cities by search query', async () => {
    const user = userEvent.setup()
    renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'Екат')
    expect(screen.getByTestId('city-option-ekaterinburg')).toBeInTheDocument()
  })

  // TODO: uncomment when more cities are enabled
  // it('filters out non-matching cities', async () => {
  //   const user = userEvent.setup()
  //   renderPicker()
  //
  //   await user.type(screen.getByTestId('city-search-input'), 'Каз')
  //   expect(screen.getByTestId('city-option-kazan')).toBeInTheDocument()
  //   expect(screen.queryByTestId('city-option-moscow')).not.toBeInTheDocument()
  // })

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
    expect(option.className).toContain('bg-primary/10')
    expect(option.querySelector('svg:last-child')).toBeTruthy()
  })

  it('calls onSelect and onOpenChange when city clicked', async () => {
    const user = userEvent.setup()
    const props = renderPicker()

    await user.click(screen.getByTestId('city-option-ekaterinburg'))
    expect(props.onSelect).toHaveBeenCalledWith(ekb)
    expect(props.onOpenChange).toHaveBeenCalledWith(false)
  })

  // TODO: uncomment when more cities are enabled
  // it('clears search after selecting a city', async () => {
  //   const user = userEvent.setup()
  //   const props = renderPicker()
  //
  //   await user.type(screen.getByTestId('city-search-input'), 'Мос')
  //   expect(screen.queryByTestId('city-option-kazan')).not.toBeInTheDocument()
  //
  //   await user.click(screen.getByTestId('city-option-moscow'))
  //   expect(props.onSelect).toHaveBeenCalled()
  //   const input = screen.getByTestId('city-search-input') as HTMLInputElement
  //   expect(input.value).toBe('')
  // })

  it('search is case-insensitive', async () => {
    const user = userEvent.setup()
    renderPicker()

    await user.type(screen.getByTestId('city-search-input'), 'екатеринбург')
    expect(screen.getByTestId('city-option-ekaterinburg')).toBeInTheDocument()
  })
})
