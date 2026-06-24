import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  contentApi: { generate: vi.fn() },
  mastersApi: { getMyProfile: vi.fn() },
}))

// StyledQr pulls in a canvas/QR lib — stub it so the test stays a pure render check.
vi.mock('@/components/master/StyledQr', () => ({ StyledQr: () => <div data-testid="qr-stub" /> }))

import { ContentStudio } from '../ContentStudio'
import { contentApi, mastersApi } from '@/lib/api'

const mockGenerate = vi.mocked(contentApi.generate)
const mockGetProfile = vi.mocked(mastersApi.getMyProfile)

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
  mockGetProfile.mockResolvedValue({ data: { success: true, data: { id: 'm1', services: [{ id: 's1', title: 'Маникюр' }] } } } as never)
})

describe('ContentStudio', () => {
  it('renders the generate control without a platform selector', async () => {
    await act(async () => { render(<ContentStudio />, { wrapper }) })
    await waitFor(() => expect(screen.getByTestId('content-generate-btn')).toBeInTheDocument())
    // The platform split is gone — no «Площадка»/«Тон» selectors anymore.
    expect(screen.queryByText('Площадка')).not.toBeInTheDocument()
    expect(screen.queryByText('Тон')).not.toBeInTheDocument()
  })

  it('generates a style gallery and substitutes the {link} token with the booking URL', async () => {
    mockGenerate.mockResolvedValue({ data: { success: true, data: generated } } as never)
    const user = userEvent.setup()

    await act(async () => { render(<ContentStudio />, { wrapper }) })
    await user.click(screen.getByTestId('content-generate-btn'))

    await waitFor(() => expect(screen.getAllByTestId('content-variant').length).toBe(2))
    // No platform/tone in the request — just the optional serviceId.
    expect(mockGenerate).toHaveBeenCalledWith({ serviceId: undefined })
    const results = screen.getByTestId('content-results')
    expect(results).not.toHaveTextContent('{link}')
    expect(results).toHaveTextContent(/m\/anna-nails/)
  })
})
