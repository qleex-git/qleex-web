import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { CitySearchSection } from '../CitySearchSection'
import { POPULAR_SERVICES } from '@/lib/categories'

const selectedCity = { id: 'ekaterinburg', slug: 'ekaterinburg', name: 'Екатеринбург', timezone: 'Asia/Yekaterinburg' }

describe('CitySearchSection', () => {
  it('renders city name', () => {
    render(<CitySearchSection selectedCity={selectedCity as never} onCitySelect={vi.fn()} />)
    expect(screen.getByText(/Екатеринбург/)).toBeInTheDocument()
  })

  it('чипы услуг ходят единым форматом «категория + услуга» с городом', () => {
    render(<CitySearchSection selectedCity={selectedCity as never} onCitySelect={vi.fn()} />)
    const links = Array.from(document.querySelectorAll('a'))
    expect(links).toHaveLength(POPULAR_SERVICES.length)
    // category=<ENUM> — обязательный якорь формата; q несёт точную услугу
    // (ярусная выдача на бэке); city — slug выбранного города.
    for (const a of links) {
      const href = a.getAttribute('href') ?? ''
      expect(href).toMatch(/^\/masters\?category=[A-Z_]+&/)
      expect(href).toContain('q=')
      expect(href).toContain('city=ekaterinburg')
    }
  })

  it('«Окрашивание» прибит к COLORING', () => {
    render(<CitySearchSection selectedCity={selectedCity as never} onCitySelect={vi.fn()} />)
    const coloring = Array.from(document.querySelectorAll('a')).find(
      (a) => a.textContent === 'Окрашивание',
    )
    expect(coloring?.getAttribute('href')).toContain('category=COLORING')
    expect(coloring?.getAttribute('href')).toContain(`q=${encodeURIComponent('Окрашивание')}`)
  })
})
