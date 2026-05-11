import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))

import { FooterSection } from '../FooterSection'

describe('FooterSection', () => {
  it('renders Qleex brand name', () => {
    // Sprint 2 (legal foundation, 2026-05-09) added LegalFooter which also
    // mentions "Qleex" in the entity name + support email + LegalFooter
    // operator block. The hero brand mark is one of N occurrences now —
    // getAllByText is the right matcher; brand-name presence (≥1 hit) is
    // the actual contract. (mac-dev / master merge resolution: identical
    // semantics; using the named-variable form for readability.)
    render(<FooterSection />)
    const matches = screen.getAllByText('Qleex')
    expect(matches.length).toBeGreaterThan(0)
  })

  it('renders footer links', () => {
    render(<FooterSection />)
    const links = document.querySelectorAll('a')
    expect(links.length).toBeGreaterThanOrEqual(3)
  })
})
