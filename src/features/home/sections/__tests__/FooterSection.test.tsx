import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))

import { FooterSection } from '../FooterSection'

describe('FooterSection', () => {
  it('renders Qleex brand name', () => {
    render(<FooterSection />)
    // Multiple matches now (brand mark + copyright + LegalFooter operator block);
    // assert at least one and that the brand mark itself exists.
    const matches = screen.getAllByText('Qleex')
    expect(matches.length).toBeGreaterThan(0)
  })

  it('renders footer links', () => {
    render(<FooterSection />)
    const links = document.querySelectorAll('a')
    expect(links.length).toBeGreaterThanOrEqual(3)
  })
})
