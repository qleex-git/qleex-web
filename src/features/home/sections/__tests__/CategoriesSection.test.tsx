import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'

import { CategoriesSection } from '../CategoriesSection'
import { CATEGORY_OPTIONS } from '@/lib/categories'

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

  it('renders the FULL taxonomy-v2 rail from the canonical module', () => {
    const { container } = render(<CategoriesSection />)
    const links = Array.from(container.querySelectorAll('a'))
    expect(links).toHaveLength(CATEGORY_OPTIONS.length) // все 12
    expect(links.map((a) => a.textContent)).toEqual(CATEGORY_OPTIONS.map((o) => o.label))
  })

  it('maps «Окрашивание» to the COLORING enum (not its localized name)', () => {
    const { container } = render(<CategoriesSection />)
    const coloring = Array.from(container.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Окрашивание'),
    )
    expect(coloring?.getAttribute('href')).toContain('category=COLORING')
  })

  it('includes «Другое» in the rail (продуктовое решение 2026-06-10)', () => {
    const { container } = render(<CategoriesSection />)
    const other = Array.from(container.querySelectorAll('a')).find((a) =>
      a.textContent === 'Другое',
    )
    expect(other?.getAttribute('href')).toContain('category=OTHER')
  })
})
