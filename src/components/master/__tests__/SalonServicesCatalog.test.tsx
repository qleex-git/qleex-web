import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'form-sheet' }, children) : null,
}))

const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()

vi.mock('@/hooks/useSalonServices', () => ({
  useSalonServices: vi.fn(() => ({
    data: [
      { id: 'svc1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true, category: 'HAIRCUTS' },
      { id: 'svc2', title: 'Массаж', price: 2000, durationMinutes: 90, active: true, category: 'MASSAGE' },
      { id: 'svc3', title: 'Старая услуга', price: 500, durationMinutes: 30, active: false, category: null },
    ],
    isLoading: false,
  })),
  useCreateSalonService: vi.fn(() => ({ mutateAsync: mockCreate, isPending: false })),
  useUpdateSalonService: vi.fn(() => ({ mutateAsync: mockUpdate, isPending: false })),
  useDeleteSalonService: vi.fn(() => ({ mutate: mockDelete, isPending: false })),
}))

import { SalonServicesCatalog } from '../SalonServicesCatalog'
import { useSalonServices } from '@/hooks/useSalonServices'

describe('SalonServicesCatalog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders active services', () => {
    render(<SalonServicesCatalog />)
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    // 'Массаж' may match both the category label and the service — use getAllByText
    expect(screen.getAllByText('Массаж').length).toBeGreaterThanOrEqual(1)
  })

  it('shows the taxonomy-v2 category badge for a categorised service', () => {
    render(<SalonServicesCatalog />)
    expect(screen.getByText('Стрижки')).toBeInTheDocument() // HAIRCUTS label
  })

  it('renders inactive services in archive section', () => {
    render(<SalonServicesCatalog />)
    expect(screen.getByText('Старая услуга')).toBeInTheDocument()
  })

  it('shows loading spinner when loading', () => {
    vi.mocked(useSalonServices).mockReturnValueOnce({ data: [], isLoading: true } as never)
    const { container } = render(<SalonServicesCatalog />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('renders service info in DOM', () => {
    render(<SalonServicesCatalog />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('Стрижка')
  })
})
