/**
 * Smoke tests for static/near-static home page sections.
 * These components render predefined content with minimal dynamic logic.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useScrollReveal', () => ({ useScrollReveal: () => ({ ref: { current: null }, visible: true }) }))
vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))
vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => 'client' }))

import { CollectionsSection } from '../CollectionsSection'
import { HowItWorksSection } from '../HowItWorksSection'
import { FaqSection } from '../FaqSection'
import { CtaBannerSection } from '../CtaBannerSection'

describe('CollectionsSection', () => {
  it('renders collection cards', () => {
    render(<CollectionsSection />)
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(50)
  })
})

describe('HowItWorksSection', () => {
  it('renders step timeline', () => {
    render(<HowItWorksSection />)
    expect(screen.getByText(/Как это работает|Шаг 1|Найдите/i)).toBeInTheDocument()
  })
})

describe('FaqSection', () => {
  it('renders FAQ questions', () => {
    render(<FaqSection />)
    // FAQ has summary/details elements
    const details = document.querySelectorAll('details')
    expect(details.length).toBeGreaterThanOrEqual(1)
  })
})

describe('CtaBannerSection', () => {
  it('renders CTA banner for masters', () => {
    render(<CtaBannerSection />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/мастер|стать|подключ/i)
  })
})
