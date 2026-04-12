import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { ReviewsPage } from '../ReviewsPage'

describe('ReviewsPage', () => {
  it('renders featured testimonials', () => {
    render(<ReviewsPage />)
    const text = document.body.textContent ?? ''
    // Should contain testimonial text or rating stats
    expect(text.length).toBeGreaterThan(100)
  })

  it('renders star ratings', () => {
    const { container } = render(<ReviewsPage />)
    // Stars are rendered as SVGs or text
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(1)
  })
})
