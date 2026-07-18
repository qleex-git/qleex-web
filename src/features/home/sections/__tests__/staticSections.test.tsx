/**
 * Smoke tests for static/near-static home page sections.
 * These components render predefined content with minimal dynamic logic.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useScrollReveal', () => ({ useScrollReveal: () => ({ ref: { current: null }, visible: true }) }))
vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))
vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => 'client' }))
vi.mock('@/stores/city', () => ({
  useCityStore: vi.fn(() => ({ selectedCity: { id: 'ekb', name: 'Екатеринбург' } })),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: { list: vi.fn().mockResolvedValue({ data: { success: true, data: [] } }) },
}))

import { CollectionsSection } from '../CollectionsSection'
import { HowItWorksSection } from '../HowItWorksSection'
import { FaqSection } from '../FaqSection'
import { CtaBannerSection } from '../CtaBannerSection'

let qc: QueryClient

function renderWithQuery(ui: React.ReactElement) {
  return render(
    <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
  )
}

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('CollectionsSection', () => {
  it('renders nothing until real collections exist (hidden, not a blurred "Скоро" preview)', () => {
    // Collections ship hidden (return null) until real, routable collections
    // exist — instead of the old permanently-blurred "Скоро" grid.
    const { container } = renderWithQuery(<CollectionsSection />)
    expect(container).toBeEmptyDOMElement()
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
