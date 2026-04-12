import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { CitySearchSection } from '../CitySearchSection'

const selectedCity = { id: 'ekaterinburg', slug: 'ekaterinburg', name: 'Екатеринбург', timezone: 'Asia/Yekaterinburg' }

describe('CitySearchSection', () => {
  it('renders city name', () => {
    render(<CitySearchSection selectedCity={selectedCity as never} onCitySelect={vi.fn()} />)
    expect(screen.getByText(/Екатеринбург/)).toBeInTheDocument()
  })

  it('renders service category links', () => {
    render(<CitySearchSection selectedCity={selectedCity as never} onCitySelect={vi.fn()} />)
    const links = document.querySelectorAll('a')
    expect(links.length).toBeGreaterThanOrEqual(1)
  })
})
