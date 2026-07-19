import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

// mastersApi.importClients* are mocked to return the ALREADY-UNWRAPPED DTO (the real methods do
// `.then(r => r.data.data!)`), so resolve with the bare object, not an ApiResponse envelope.
vi.mock('@/lib/api', () => ({
  mastersApi: {
    importClientsPreview: vi.fn(),
    importClientsCommit: vi.fn(),
    importClientsRevert: vi.fn(),
  },
}))

// The global setup mock of next/navigation omits notFound() — re-mock so the flag guard can call it.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

import ClientImportPage from '../page'
import { mastersApi } from '@/lib/api'
import { notFound } from 'next/navigation'

const mockPreview = vi.mocked(mastersApi.importClientsPreview)
const mockCommit = vi.mocked(mastersApi.importClientsCommit)
const mockNotFound = vi.mocked(notFound)

const previewData = {
  totalRows: 2,
  truncated: false,
  mappedColumns: ['NAME', 'PHONE'],
  toCreate: 1,
  toLink: 1,
  toSkip: 0,
  degraded: 0,
  rows: [
    { rowNumber: 1, name: 'Анна', phone: '+79001112233', email: null, action: 'CREATE', existingClientId: null, degraded: false, issues: [] },
    { rowNumber: 2, name: 'Борис', phone: '+79002223344', email: null, action: 'LINK_EXISTING', existingClientId: 'c1', degraded: false, issues: [] },
  ],
}

const csvFile = () => new File(['name,phone\nАнна,+79001112233'], 'clients.csv', { type: 'text/csv' })

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_CLIENT_IMPORT_ENABLED', 'true')
})

describe('Client Import Page', () => {
  it('calls notFound() when the import flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_IMPORT_ENABLED', 'false')
    expect(() => render(<ClientImportPage />)).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('renders the upload step (preview button disabled until a file is picked) when the flag is on', () => {
    render(<ClientImportPage />)
    expect(screen.getByRole('heading', { name: 'Импорт базы клиентов' })).toBeInTheDocument()
    expect(screen.getByTestId('import-preview-btn')).toBeDisabled()
  })

  it('runs a dry-run preview → shows the summary, a row and the commit button', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, csvFile())
    await user.click(screen.getByTestId('import-preview-btn'))

    await waitFor(() => expect(mockPreview).toHaveBeenCalledTimes(1))
    expect(await screen.findByTestId('import-commit-btn')).toBeInTheDocument()
    // Both parsed rows render (CREATE + LINK_EXISTING). Row names are unique — unlike the action
    // labels, which also appear as summary-stat headers (e.g. «Привязать» shows twice by design).
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('Борис')).toBeInTheDocument()
    expect(screen.getAllByText('Привязать').length).toBeGreaterThanOrEqual(1) // LINK_EXISTING badge + stat
  })

  it('blocks the commit until the 152-FZ attestation is ticked', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, csvFile())
    await user.click(screen.getByTestId('import-preview-btn'))

    expect(await screen.findByTestId('import-commit-btn')).toBeDisabled()
    await user.click(screen.getByTestId('import-consent-checkbox'))
    expect(screen.getByTestId('import-commit-btn')).toBeEnabled()
  })

  it('commits the import with the attestation → shows the result with the done button', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    mockCommit.mockResolvedValue({
      batchId: 'b1', created: 1, linked: 1, skippedExistingAccount: 0, skippedDuplicateInFile: 0, skippedEmpty: 0,
    } as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, csvFile())
    await user.click(screen.getByTestId('import-preview-btn'))
    await user.click(await screen.findByTestId('import-consent-checkbox'))
    await user.click(screen.getByTestId('import-commit-btn'))

    await waitFor(() => expect(mockCommit).toHaveBeenCalledTimes(1))
    // The attestation must actually reach the API — a checkbox that only gates the button is theatre.
    expect(mockCommit).toHaveBeenCalledWith(expect.any(File), expect.any(String), true)
    expect(await screen.findByTestId('import-done-btn')).toBeInTheDocument()
    expect(screen.getByText(/Импорт завершён/)).toBeInTheDocument()
  })

  it('accepts an xlsx export (the backend routes on magic bytes, not the extension)', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const xlsx = new File(['PK'], 'yclients-export.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    await user.upload(input, xlsx)
    // Rejected files never reach the preview button's enabled state.
    expect(screen.getByTestId('import-preview-btn')).toBeEnabled()
    await user.click(screen.getByTestId('import-preview-btn'))
    await waitFor(() => expect(mockPreview).toHaveBeenCalledTimes(1))
  })
})
