import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))
vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

const mockCreateMutate = vi.fn()
const mockUpdateMutate = vi.fn()
const mockDeleteMutate = vi.fn()
let mockTags = [
  { id: 't1', name: 'VIP', color: '#EF4444' },
  { id: 't2', name: 'Аллергик', color: '#F59E0B' },
]

vi.mock('@/hooks/useClientCrm', () => ({
  useTags: () => ({ data: mockTags }),
  useCreateTag: () => ({ mutate: mockCreateMutate, isPending: false }),
  useUpdateTag: () => ({ mutate: mockUpdateMutate, isPending: false }),
  useDeleteTag: () => ({ mutate: mockDeleteMutate, isPending: false }),
}))

import { TagsManager } from '../TagsManager'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('TagsManager', () => {
  beforeEach(() => {
    mockCreateMutate.mockClear()
    mockUpdateMutate.mockClear()
    mockDeleteMutate.mockClear()
    mockTags = [
      { id: 't1', name: 'VIP', color: '#EF4444' },
      { id: 't2', name: 'Аллергик', color: '#F59E0B' },
    ]
  })

  it('renders existing tags', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    const names = screen.getAllByTestId('tag-name')
    expect(names).toHaveLength(2)
    expect(names[0]).toHaveTextContent('VIP')
    expect(names[1]).toHaveTextContent('Аллергик')
  })

  it('shows add form on button click', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    fireEvent.click(screen.getByTestId('add-tag-btn'))
    expect(screen.getByTestId('new-tag-name')).toBeInTheDocument()
  })

  it('create submits with name and color', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    fireEvent.click(screen.getByTestId('add-tag-btn'))
    fireEvent.change(screen.getByTestId('new-tag-name'), { target: { value: 'Premium' } })
    fireEvent.click(screen.getByTestId('create-tag-btn'))
    expect(mockCreateMutate).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Premium' }),
      expect.anything(),
    )
  })

  it('edit opens inline editor', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    const editBtns = screen.getAllByTestId('edit-tag-btn')
    fireEvent.click(editBtns[0]!)
    expect(screen.getByTestId('edit-tag-name')).toHaveValue('VIP')
  })

  it('delete shows confirmation dialog', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    const deleteBtns = screen.getAllByTestId('delete-tag-btn')
    fireEvent.click(deleteBtns[0]!)
    expect(screen.getByText('Удалить тег?')).toBeInTheDocument()
  })

  it('confirms delete calls mutation', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    const deleteBtns = screen.getAllByTestId('delete-tag-btn')
    fireEvent.click(deleteBtns[0]!)
    fireEvent.click(screen.getByTestId('confirm-delete'))
    expect(mockDeleteMutate).toHaveBeenCalledWith('t1', expect.anything())
  })

  it('shows count', () => {
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('tag-count')).toHaveTextContent('Тегов: 2 / 50')
  })

  it('shows empty state', () => {
    mockTags = []
    render(<TagsManager open={true} onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('empty-state')).toHaveTextContent('Нет тегов')
  })
})
