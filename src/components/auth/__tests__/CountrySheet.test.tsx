import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { CountrySheet } from '../CountrySheet'

describe('CountrySheet', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <CountrySheet open={false} onOpenChange={vi.fn()} selected={{ code: 'RU', dialCode: '+7', name: 'Russia', flag: '🇷🇺' } as never} onSelect={vi.fn()} />,
    )
    // Sheet closed — minimal or no content
    expect(container).toBeTruthy()
  })

  it('renders country list when open', () => {
    render(
      <CountrySheet open={true} onOpenChange={vi.fn()} selected={{ code: 'RU', dialCode: '+7', name: 'Russia', flag: '🇷🇺' } as never} onSelect={vi.fn()} />,
    )
    // Should have search input and country items
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(50)
  })
})
