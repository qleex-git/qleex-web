import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'form-sheet' }, children) : null,
}))

const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()

vi.mock('@/hooks/useSalonResources', () => ({
  useSalonResources: vi.fn(() => ({
    data: [
      { id: 'r1', name: 'Кабинет 1', kind: 'ROOM', sortOrder: 0, active: true },
      { id: 'r2', name: 'Лазер', kind: 'EQUIPMENT', sortOrder: 1, active: true },
      { id: 'r3', name: 'Старый кабинет', kind: 'ROOM', sortOrder: 2, active: false },
    ],
    isLoading: false,
  })),
  useCreateSalonResource: vi.fn(() => ({ mutate: mockCreate, isPending: false })),
  useUpdateSalonResource: vi.fn(() => ({ mutate: mockUpdate, isPending: false })),
  useDeleteSalonResource: vi.fn(() => ({ mutate: mockDelete, isPending: false })),
}))

import { SalonResourcesCatalog } from '../SalonResourcesCatalog'
import { useSalonResources } from '@/hooks/useSalonResources'

describe('SalonResourcesCatalog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders active resources with their kind label', () => {
    render(<SalonResourcesCatalog />)
    expect(screen.getByText('Кабинет 1')).toBeInTheDocument()
    expect(screen.getByText('Лазер')).toBeInTheDocument()
    expect(screen.getByText('Оборудование')).toBeInTheDocument()
  })

  it('renders inactive resources in the archive section', () => {
    render(<SalonResourcesCatalog />)
    expect(screen.getByText('Старый кабинет')).toBeInTheDocument()
    expect(screen.getByText('Архив')).toBeInTheDocument()
  })

  it('shows a loading spinner while loading', () => {
    vi.mocked(useSalonResources).mockReturnValueOnce({ data: [], isLoading: true } as never)
    const { container } = render(<SalonResourcesCatalog />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('shows an empty state when there are no resources', () => {
    vi.mocked(useSalonResources).mockReturnValueOnce({ data: [], isLoading: false } as never)
    render(<SalonResourcesCatalog />)
    expect(screen.getByText(/Пока нет ни одного кабинета/)).toBeInTheDocument()
  })

  it('creates a resource from the add form', () => {
    render(<SalonResourcesCatalog />)
    fireEvent.click(screen.getByText('Добавить ресурс'))
    const input = screen.getByPlaceholderText('Кабинет 1') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Кабинет 3' } })
    fireEvent.click(screen.getByText('Добавить'))
    expect(mockCreate).toHaveBeenCalledWith(
      { name: 'Кабинет 3', kind: 'ROOM' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('updates a resource kind from the edit form', () => {
    render(<SalonResourcesCatalog />)
    fireEvent.click(screen.getByLabelText('Изменить Кабинет 1'))
    const kindSelect = screen.getByLabelText('Тип') as HTMLSelectElement
    fireEvent.change(kindSelect, { target: { value: 'EQUIPMENT' } })
    fireEvent.click(screen.getByText('Сохранить'))
    expect(mockUpdate).toHaveBeenCalledWith(
      { id: 'r1', name: 'Кабинет 1', kind: 'EQUIPMENT' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('deactivates a resource from the edit form', () => {
    render(<SalonResourcesCatalog />)
    fireEvent.click(screen.getByLabelText('Изменить Кабинет 1'))
    fireEvent.click(screen.getByText('Деактивировать ресурс'))
    expect(mockDelete).toHaveBeenCalledWith('r1', expect.objectContaining({ onSuccess: expect.any(Function) }))
  })
})
