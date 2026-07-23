import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  masterCredentialsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    reorder: vi.fn(),
  },
}))

const mockUpload = vi.fn()
vi.mock('@/hooks/useUpload', () => ({
  useUpload: () => ({ upload: mockUpload, isUploading: false, error: null }),
}))

// Deterministic upload trigger — the real dropzone/FileReader path is exercised
// by ImageUpload's own tests; here we only care that a pick drives onUpload.
vi.mock('@/components/ui/ImageUpload', () => ({
  ImageUpload: ({ onUpload }: { onUpload: (f: File) => void }) => (
    <button type="button" onClick={() => onUpload(new File([''], 'doc.jpg', { type: 'image/jpeg' }))}>
      mock-pick
    </button>
  ),
}))

import CredentialsPage from '../page'
import { masterCredentialsApi } from '@/lib/api'

const mockList = vi.mocked(masterCredentialsApi.list)
const mockCreate = vi.mocked(masterCredentialsApi.create)
const mockRemove = vi.mocked(masterCredentialsApi.remove)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const cred = {
  id: 'c1',
  title: 'Диплом косметолога',
  url: 'https://cdn/x.jpg',
  kind: 'DIPLOMA' as const,
  issuer: 'Центр «Красота»',
  issuedYear: 2023,
  sortOrder: 0,
  moderationStatus: 'APPROVED' as const,
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUpload.mockResolvedValue({ publicUrl: 'https://cdn/x.jpg', key: 'k1' })
})

describe('Master Credentials Page', () => {
  it('renders the "Документы" heading and empty state', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    await act(async () => { render(<CredentialsPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByText('Пока нет документов')).toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Документы' })).toBeInTheDocument()
  })

  it('renders an existing credential with its metadata', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [cred] } } as never)
    await act(async () => { render(<CredentialsPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByText('Диплом косметолога')).toBeInTheDocument())
    expect(screen.getByText('Диплом')).toBeInTheDocument()
    expect(screen.getByText(/Центр «Красота» · 2023/)).toBeInTheDocument()
  })

  it('creates a credential: upload → title → submit sends url + storageKey + defaults', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    mockCreate.mockResolvedValue({ data: { success: true, data: cred } } as never)

    await act(async () => { render(<CredentialsPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByText('Пока нет документов')).toBeInTheDocument())

    await act(async () => { fireEvent.click(screen.getByText('mock-pick')) })
    await waitFor(() => expect(mockUpload).toHaveBeenCalled())

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Мой диплом' } })

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Добавить документ' })) })

    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Мой диплом',
        kind: 'CERTIFICATE',
        url: 'https://cdn/x.jpg',
        storageKey: 'k1',
      }),
    ))
  })

  it('deletes a credential after confirmation', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [cred] } } as never)
    mockRemove.mockResolvedValue({ data: { success: true, data: null } } as never)

    await act(async () => { render(<CredentialsPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByText('Диплом косметолога')).toBeInTheDocument())

    await act(async () => { fireEvent.click(screen.getByLabelText('Удалить')) })
    await waitFor(() => expect(screen.getByTestId('credential-delete-confirm-confirm')).toBeInTheDocument())
    await act(async () => { fireEvent.click(screen.getByTestId('credential-delete-confirm-confirm')) })

    await waitFor(() => expect(mockRemove).toHaveBeenCalledWith('c1'))
  })
})
