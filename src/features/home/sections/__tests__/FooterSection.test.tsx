import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))

import { FooterSection } from '../FooterSection'

describe('FooterSection', () => {
  it('renders Qleex brand name', () => {
    render(<FooterSection />)
    expect(screen.getByText('Qleex')).toBeInTheDocument()
  })

  it('renders footer links', () => {
    render(<FooterSection />)
    const links = document.querySelectorAll('a')
    expect(links.length).toBeGreaterThanOrEqual(3)
  })
})
