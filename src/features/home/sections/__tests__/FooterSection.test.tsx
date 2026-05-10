import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))

import { FooterSection } from '../FooterSection'

describe('FooterSection', () => {
  it('renders Qleex brand name', () => {
    // Sprint 2 (legal foundation, 2026-05-09) added LegalFooter which also
    // mentions "Qleex" in the entity name and support email. The hero brand
    // mark is one of N occurrences now — getAllByText is the right matcher
    // here; brand-name presence (≥1 hit) is the actual contract.
    render(<FooterSection />)
    expect(screen.getAllByText('Qleex').length).toBeGreaterThanOrEqual(1)
  })

  it('renders footer links', () => {
    render(<FooterSection />)
    const links = document.querySelectorAll('a')
    expect(links.length).toBeGreaterThanOrEqual(3)
  })
})
