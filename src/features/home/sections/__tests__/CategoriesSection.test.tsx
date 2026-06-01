import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'

import { CategoriesSection } from '../CategoriesSection'

describe('CategoriesSection', () => {
  it('renders category chips as links to the structured ?category= catalog filter', () => {
    const { container } = render(<CategoriesSection />)
    const links = Array.from(container.querySelectorAll('a'))
    expect(links.length).toBeGreaterThanOrEqual(3)
    // Every chip targets the catalog with a category enum, never a free-text
    // `q=` search — that's the whole point: clean, shareable, ASCII URLs.
    for (const a of links) {
      const href = a.getAttribute('href') ?? ''
      expect(href).toMatch(/^\/masters\?category=[A-Z_]+/)
      expect(href).not.toContain('q=')
    }
  })

  it('maps «Волосы» to the HAIR enum (not its localized name)', () => {
    const { container } = render(<CategoriesSection />)
    const hair = Array.from(container.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Волос'),
    )
    expect(hair?.getAttribute('href')).toContain('category=HAIR')
  })

  it('excludes the OTHER/«Другое» category from the rail', () => {
    const { container } = render(<CategoriesSection />)
    const text = container.textContent ?? ''
    expect(text).not.toContain('Другое')
    expect(container.innerHTML).not.toContain('category=OTHER')
  })
})
