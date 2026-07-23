import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  masterCredentialsApi: { listForMaster: vi.fn() },
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}))

import { CredentialsSection } from '../CredentialsSection'
import { masterCredentialsApi } from '@/lib/api'

const mockList = vi.mocked(masterCredentialsApi.listForMaster)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const approved = {
  id: 'c1', title: 'Сертификат по маникюру', url: 'https://cdn/a.jpg',
  kind: 'CERTIFICATE' as const, issuer: 'Академия', issuedYear: 2022,
  sortOrder: 0, moderationStatus: 'APPROVED' as const,
}

beforeEach(() => vi.clearAllMocks())

describe('CredentialsSection (public)', () => {
  it('renders nothing when the master has no credentials', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    const { container } = render(<CredentialsSection masterId="m1" />, { wrapper })
    await waitFor(() => expect(mockList).toHaveBeenCalledWith('m1'))
    expect(screen.queryByText('Дипломы и сертификаты')).not.toBeInTheDocument()
    expect(container.textContent).toBe('')
  })

  it('renders the trust block with title, kind and meta', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [approved] } } as never)
    await act(async () => { render(<CredentialsSection masterId="m1" />, { wrapper }) })
    await waitFor(() => expect(screen.getByText('Дипломы и сертификаты')).toBeInTheDocument())
    expect(screen.getByText('Сертификат по маникюру')).toBeInTheDocument()
    expect(screen.getByText(/Сертификат · Академия · 2022/)).toBeInTheDocument()
  })

  it('never shows a REJECTED credential', async () => {
    mockList.mockResolvedValue({
      data: { success: true, data: [{ ...approved, id: 'c2', title: 'Отклонённый', moderationStatus: 'REJECTED' }] },
    } as never)
    render(<CredentialsSection masterId="m1" />, { wrapper })
    await waitFor(() => expect(mockList).toHaveBeenCalled())
    expect(screen.queryByText('Отклонённый')).not.toBeInTheDocument()
    expect(screen.queryByText('Дипломы и сертификаты')).not.toBeInTheDocument()
  })
})
