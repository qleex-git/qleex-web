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
  useCityStore: vi.fn(() => ({ selectedCity: { id: 'ekb', name: 'Екатеринбург', slug: 'ekaterinburg' } })),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: { list: vi.fn() },
}))

import { mastersApi } from '@/lib/api'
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
  vi.mocked(mastersApi.list).mockReset()
})

/* CollectionsSection moved out of this file: it is no longer a "static/near-static"
 * section — its probes are viewport-gated, so it needs an IntersectionObserver
 * fixture. Full coverage (request budget, supply degradation, a11y) now lives in
 * `CollectionsSection.test.tsx`. */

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
  // Needs the query provider now: the slot reads the referral programme (disabled
  // for an anonymous visitor, but the hook is still mounted).
  it('renders CTA banner for masters', () => {
    renderWithQuery(<CtaBannerSection />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/мастер|стать|подключ/i)
  })
})
