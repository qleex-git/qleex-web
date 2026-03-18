import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from 'sonner'
import { DataExportButton } from '../DataExportButton'

const mocks = vi.hoisted(() => ({
  exportMyData: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  authApi: {
    exportMyData: mocks.exportMyData,
  },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

function renderButton() {
  render(<DataExportButton />, { wrapper })
}

describe('DataExportButton', () => {
  let createObjectURLSpy: ReturnType<typeof vi.fn>
  let revokeObjectURLSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mocks.exportMyData.mockReset()
    createObjectURLSpy = vi.fn(() => 'blob:test-url')
    revokeObjectURLSpy = vi.fn()
    globalThis.URL.createObjectURL = createObjectURLSpy as typeof URL.createObjectURL
    globalThis.URL.revokeObjectURL = revokeObjectURLSpy as typeof URL.revokeObjectURL
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders button with correct text', () => {
    renderButton()
    expect(screen.getByTestId('data-export-trigger')).toBeInTheDocument()
    expect(screen.getByText('Скачать мои данные')).toBeInTheDocument()
  })

  it('shows confirmation dialog before download', async () => {
    const user = userEvent.setup()
    renderButton()
    await user.click(screen.getByTestId('data-export-trigger'))
    expect(screen.getByText(/Экспорт содержит все ваши персональные данные/)).toBeInTheDocument()
    expect(screen.getByTestId('data-export-confirm')).toBeInTheDocument()
  })

  it('triggers download on success', async () => {
    const zipData = new Uint8Array([1, 2, 3])
    mocks.exportMyData.mockResolvedValue({ data: zipData })

    const user = userEvent.setup()
    renderButton()
    await user.click(screen.getByTestId('data-export-trigger'))
    await user.click(screen.getByTestId('data-export-confirm'))

    await waitFor(() => expect(mocks.exportMyData).toHaveBeenCalledOnce())
    await waitFor(() => expect(createObjectURLSpy).toHaveBeenCalled())
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Данные экспортированы'))
  })

  it('shows error toast on failure', async () => {
    const fakeBlob = {
      text: () => Promise.resolve(JSON.stringify({ error: 'Ошибка сервера' })),
      [Symbol.toStringTag]: 'Blob',
    }
    Object.setPrototypeOf(fakeBlob, Blob.prototype)
    mocks.exportMyData.mockRejectedValue({ response: { data: fakeBlob } })

    const user = userEvent.setup()
    renderButton()
    await user.click(screen.getByTestId('data-export-trigger'))
    await user.click(screen.getByTestId('data-export-confirm'))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Ошибка сервера'), { timeout: 3000 })
  })

  it('handles rate limit error with nextAvailableAt', async () => {
    const fakeBlob = {
      text: () => Promise.resolve(JSON.stringify({ error: 'Rate limited', details: { nextAvailableAt: '2026-03-19T12:00:00Z' } })),
      [Symbol.toStringTag]: 'Blob',
    }
    Object.setPrototypeOf(fakeBlob, Blob.prototype)
    mocks.exportMyData.mockRejectedValue({ response: { data: fakeBlob } })

    const user = userEvent.setup()
    renderButton()
    await user.click(screen.getByTestId('data-export-trigger'))
    await user.click(screen.getByTestId('data-export-confirm'))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Экспорт будет доступен после')), { timeout: 3000 })
  })

  it('shows fallback error for non-parseable blob', async () => {
    const errorBlob = new Blob(['not json'], { type: 'text/plain' })
    mocks.exportMyData.mockRejectedValue({ response: { data: errorBlob } })

    const user = userEvent.setup()
    renderButton()
    await user.click(screen.getByTestId('data-export-trigger'))
    await user.click(screen.getByTestId('data-export-confirm'))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Не удалось экспортировать данные'))
  })
})
