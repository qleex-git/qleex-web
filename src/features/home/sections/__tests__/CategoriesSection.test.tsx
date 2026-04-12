import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useScrollReveal', () => ({ useScrollReveal: () => ({ ref: { current: null }, visible: true }) }))

import { CategoriesSection } from '../CategoriesSection'

describe('CategoriesSection', () => {
  it('renders category buttons', () => {
    render(<CategoriesSection />)
    // Should have at least a few service categories
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/Волос|Ногт|Бров|Массаж|Маки/i)
  })

  it('renders category icons or images', () => {
    const { container } = render(<CategoriesSection />)
    // Categories have visual elements
    expect(container.querySelectorAll('a, button').length).toBeGreaterThanOrEqual(3)
  })
})
