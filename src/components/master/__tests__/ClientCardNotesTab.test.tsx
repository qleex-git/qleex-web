import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

const mockMutate = vi.fn()

vi.mock('@/hooks/useClientCrm', () => ({
  useClientNote: vi.fn(() => ({
    data: { alert: 'Аллергия', note: 'Постоянный клиент', formula: 'Краска 6.0' },
    isLoading: false,
  })),
  useUpsertClientNote: vi.fn(() => ({ mutate: mockMutate })),
}))

import { ClientCardNotesTab } from '../ClientCardNotesTab'
import { useClientNote } from '@/hooks/useClientCrm'

describe('ClientCardNotesTab', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows loading skeleton when data is loading', () => {
    vi.mocked(useClientNote).mockReturnValue({ data: undefined, isLoading: true } as never)
    const { container } = render(<ClientCardNotesTab clientId="c1" />)
    expect(container.querySelectorAll('[class*="animate-pulse"], [class*="shimmer"]').length).toBeGreaterThan(0)
  })

  it('renders three textarea sections when data loaded', () => {
    vi.mocked(useClientNote).mockReturnValue({
      data: { alert: 'Аллергия', note: 'Постоянный', formula: 'Краска' },
      isLoading: false,
    } as never)
    render(<ClientCardNotesTab clientId="c1" />)
    // 2 textarea sections: Notes, Formula (alert moved to the sheet's pinned field)
    const textareas = screen.getAllByRole('textbox')
    expect(textareas.length).toBeGreaterThanOrEqual(2)
    // Section labels present
    expect(screen.getByText(/Формула/i)).toBeInTheDocument()
  })

  it('renders empty textareas when no note data', () => {
    vi.mocked(useClientNote).mockReturnValue({
      data: { alert: '', note: '', formula: '' },
      isLoading: false,
    } as never)
    render(<ClientCardNotesTab clientId="c1" />)
    const textareas = screen.getAllByRole('textbox')
    expect(textareas.length).toBeGreaterThanOrEqual(2)
  })

  it('shows formula section label', () => {
    vi.mocked(useClientNote).mockReturnValue({
      data: { alert: '', note: '', formula: 'Краска 6.0 + 3% оксид' },
      isLoading: false,
    } as never)
    render(<ClientCardNotesTab clientId="c1" />)
    expect(screen.getByText(/Формула/i)).toBeInTheDocument()
  })
})
