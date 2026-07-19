import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// Mutable pathname so each case can render the header "at" a route.
let mockPathname = '/masters'
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useCities', () => ({ useCities: () => ({ data: undefined, isLoading: false }) }))
// Presentational shells — stub so the test focuses on the bar itself (logo/back/title).
vi.mock('@/components/shared/ResponsiveSheet', () => ({ ResponsiveSheet: () => null }))
vi.mock('@/components/shared/CitySheet', () => ({ CityListBody: () => null }))
vi.mock('@/components/shared/ThemeToggle', () => ({ ThemeToggle: () => null }))

import { ClientMobileHeader } from '../ClientMobileHeader'

function renderAt(path: string) {
  mockPathname = path
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(ClientMobileHeader)),
  )
}

afterEach(cleanup)

describe('ClientMobileHeader', () => {
  it('returns null on the home route (the hero header owns it)', () => {
    const { container } = renderAt('/')
    expect(container.firstChild).toBeNull()
  })

  // Anon primaries (/salons, /categories, /help-center) are the audit #3 regression:
  // they used to fall outside the header's root set and render a stray back button.
  it.each(['/masters', '/salons', '/categories', '/help-center', '/about', '/bookings', '/profile'])(
    'shows the logo and NO back button on the root tab %s',
    (path) => {
      renderAt(path)
      expect(screen.getByLabelText('Главная')).toBeInTheDocument()
      expect(screen.queryByTestId('mobile-header-back')).not.toBeInTheDocument()
    },
  )

  it('shows a back button + title on a non-root titled sub-page', () => {
    renderAt('/cities')
    expect(screen.getByTestId('mobile-header-back')).toBeInTheDocument()
    expect(screen.getByText('Города')).toBeInTheDocument()
    // The logo is not shown on non-root pages (the back button replaces it).
    expect(screen.queryByLabelText('Главная')).not.toBeInTheDocument()
  })

  it('renders the nav title as a NON-heading so it cannot duplicate the page hero <h1>', () => {
    renderAt('/cities')
    expect(screen.getByText('Города')).toBeInTheDocument()
    // If the title were an <h1>/heading it would collide with the page's own hero heading.
    expect(screen.queryByRole('heading', { name: 'Города' })).not.toBeInTheDocument()
  })
})
