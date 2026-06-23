import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  contentApi: { generate: vi.fn() },
  mastersApi: { getMyProfile: vi.fn() },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

// StyledQr pulls in a canvas/QR lib — stub it so the test stays a pure render check.
vi.mock('@/components/master/StyledQr', () => ({ StyledQr: () => <div data-testid="qr-stub" /> }))

import MasterContentPage from '../page'
import { contentApi, mastersApi } from '@/lib/api'
import { notFound } from 'next/navigation'

const mockGenerate = vi.mocked(contentApi.generate)
const mockGetProfile = vi.mocked(mastersApi.getMyProfile)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const generated = {
  variants: [
    { label: 'Дружелюбный', text: '💅 Маникюр у Анны — 1500 ₽\n\nЗапись: {link}' },
    { label: 'Деловой', text: 'Маникюр — 1500 ₽. Запись: {link}' },
  ],
  bookingPath: '/m/anna-nails',
  provider: 'template',
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_CONTENT_ENABLED', 'true')
  mockGetProfile.mockResolvedValue({ data: { success: true, data: { id: 'm1', services: [{ id: 's1', title: 'Маникюр' }] } } } as never)
})

describe('Master Content Studio Page', () => {
  it('calls notFound() when the content flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTENT_ENABLED', 'false')
    expect(() => render(<MasterContentPage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('renders the generator controls when the flag is on', async () => {
    await act(async () => { render(<MasterContentPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByTestId('content-generate-btn')).toBeInTheDocument())
    expect(mockNotFound).not.toHaveBeenCalled()
  })

  it('generates variants and substitutes the {link} token with the booking URL', async () => {
    mockGenerate.mockResolvedValue({ data: { success: true, data: generated } } as never)
    const user = userEvent.setup()

    await act(async () => { render(<MasterContentPage />, { wrapper }) })
    await user.click(screen.getByTestId('content-generate-btn'))

    await waitFor(() => expect(screen.getAllByTestId('content-variant').length).toBe(2))
    expect(mockGenerate).toHaveBeenCalledWith({ platform: 'VK', tone: 'FRIENDLY', serviceId: undefined })
    // {link} token is replaced (no literal token leaks into the copyable caption)
    const results = screen.getByTestId('content-results')
    expect(results).not.toHaveTextContent('{link}')
    expect(results).toHaveTextContent(/m\/anna-nails/)
  })
})
