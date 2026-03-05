import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    checkSlug: vi.fn(),
    updateSlug: vi.fn(),
  },
}))
vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))
vi.mock('@/lib/urls', () => ({
  toClient: (path: string) => `https://qleex.com${path}`,
}))

import { SlugEditor } from '../SlugEditor'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

const mockCheckSlug = vi.mocked(mastersApi.checkSlug)
const mockUpdateSlug = vi.mocked(mastersApi.updateSlug)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const mockWriteText = vi.fn().mockResolvedValue(undefined)

// navigator.clipboard is undefined in jsdom — define once
Object.defineProperty(navigator, 'clipboard', {
  value: { writeText: mockWriteText },
  writable: true,
  configurable: true,
})

beforeEach(() => {
  vi.clearAllMocks()
  mockWriteText.mockResolvedValue(undefined)
})

describe('SlugEditor', () => {
  it('displays current slug URL as clickable link', () => {
    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })

    const link = screen.getByRole('link')
    expect(link).toHaveTextContent('qleex.com/m/anna-nails')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('copies link to clipboard + shows toast', async () => {
    const user = userEvent.setup()
    const { container } = render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })

    // Find the copy button by aria-label
    const copyBtn = container.querySelector('button[aria-label="Скопировать ссылку"]')
    expect(copyBtn).toBeTruthy()
    await user.click(copyBtn!)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Ссылка скопирована')
    })
  })

  it('share fallback: copy when navigator.share undefined', async () => {
    const user = userEvent.setup()
    const { container } = render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })

    const shareBtn = container.querySelector('button[aria-label="Поделиться ссылкой"]')
    expect(shareBtn).toBeTruthy()
    await user.click(shareBtn!)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Ссылка скопирована')
    })
  })

  it('opens editor on edit click', async () => {
    const user = userEvent.setup()
    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })

    await user.click(screen.getByText('Изменить'))

    expect(screen.getByText('Изменить ссылку')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('anna-nails')
  })

  it('shows availability check result (available + normalized hint)', async () => {
    const user = userEvent.setup()
    mockCheckSlug.mockResolvedValue({
      data: { data: { available: true, normalized: 'anna-pro', suggestion: null }, success: true },
    } as never)

    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })
    await user.click(screen.getByText('Изменить'))

    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'anna-pro')

    await waitFor(() => {
      expect(screen.getByText('Доступен')).toBeInTheDocument()
    })
  })

  it('click suggestion applies to input', async () => {
    const user = userEvent.setup()
    mockCheckSlug.mockResolvedValue({
      data: { data: { available: false, suggestion: 'anna-nails-2', normalized: null }, success: true },
    } as never)

    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })
    await user.click(screen.getByText('Изменить'))

    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'taken-slug')

    await waitFor(() => {
      expect(screen.getByText('anna-nails-2')).toBeInTheDocument()
    })

    await user.click(screen.getByText('anna-nails-2'))

    expect(input).toHaveValue('anna-nails-2')
  })

  it('saves new slug, calls onUpdated, shows toast', async () => {
    const user = userEvent.setup()
    const onUpdated = vi.fn()
    mockCheckSlug.mockResolvedValue({
      data: { data: { available: true, normalized: null, suggestion: null }, success: true },
    } as never)
    mockUpdateSlug.mockResolvedValue({
      data: { data: {}, success: true },
    } as never)

    render(<SlugEditor slug="anna-nails" onUpdated={onUpdated} />, { wrapper })
    await user.click(screen.getByText('Изменить'))

    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'anna-pro')

    await waitFor(() => {
      expect(screen.getByText('Доступен')).toBeInTheDocument()
    })

    await user.click(screen.getByText('Сохранить'))

    await waitFor(() => {
      expect(mockUpdateSlug).toHaveBeenCalledWith('anna-pro')
      expect(toast.success).toHaveBeenCalledWith('Ссылка обновлена')
      expect(onUpdated).toHaveBeenCalled()
    })
  })

  it('shows cooldown error from backend (by errorCode)', async () => {
    const user = userEvent.setup()
    mockCheckSlug.mockResolvedValue({
      data: { data: { available: true, normalized: null, suggestion: null }, success: true },
    } as never)
    mockUpdateSlug.mockRejectedValue({
      response: { data: { errorCode: 'SLUG_COOLDOWN' } },
    })

    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })
    await user.click(screen.getByText('Изменить'))

    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'anna-pro')

    await waitFor(() => {
      expect(screen.getByText('Доступен')).toBeInTheDocument()
    })

    await user.click(screen.getByText('Сохранить'))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Ссылку можно менять раз в 7 дней')
    })
  })

  it('save disabled when value unchanged', async () => {
    const user = userEvent.setup()
    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })

    await user.click(screen.getByText('Изменить'))

    expect(screen.getByText('Сохранить')).toBeDisabled()
  })

  it('aria-live status block updates on check result', async () => {
    const user = userEvent.setup()
    mockCheckSlug.mockResolvedValue({
      data: { data: { available: true, normalized: null, suggestion: null }, success: true },
    } as never)

    render(<SlugEditor slug="anna-nails" onUpdated={vi.fn()} />, { wrapper })
    await user.click(screen.getByText('Изменить'))

    const statusBlock = screen.getByRole('status')
    expect(statusBlock).toHaveAttribute('aria-live', 'polite')

    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'new-slug')

    await waitFor(() => {
      expect(statusBlock).toHaveTextContent('Доступен')
    })
  })
})
