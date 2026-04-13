import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

const mockMutate = vi.fn()

vi.mock('@/hooks/useTimeBlocks', () => ({
  useCreateTimeBlock: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? <div data-testid="sheet" data-title={title}>{children}</div> : null,
}))

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: ({ value, onChange, 'aria-label': label }: { value: string; onChange: (v: string) => void; 'aria-label'?: string }) => (
    <input
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

import { TimeBlockSheet } from '../TimeBlockSheet'
import type { TimeBlock } from '@/types/api'

function makeBlock(overrides: Partial<TimeBlock> = {}): TimeBlock {
  return {
    id: 'tb-1',
    startsAt: '2026-04-13T12:00:00Z',
    endsAt: '2026-04-13T13:00:00Z',
    reason: 'Обед',
    ...overrides,
  } as TimeBlock
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('TimeBlockSheet', () => {
  it('does not render when closed', () => {
    const { container } = render(
      <TimeBlockSheet open={false} onOpenChange={vi.fn()} date="2026-04-13" />,
    )
    expect(container.querySelector('[data-testid="sheet"]')).not.toBeInTheDocument()
  })

  it('renders title with date label when open', () => {
    render(
      <TimeBlockSheet open={true} onOpenChange={vi.fn()} date="2026-04-13" />,
    )
    const sheet = screen.getByTestId('sheet')
    expect(sheet.dataset.title).toContain('Блокировка')
    expect(sheet.dataset.title).toContain('13')
  })

  it('shows empty state text when no existing blocks', () => {
    render(
      <TimeBlockSheet open={true} onOpenChange={vi.fn()} date="2026-04-13" />,
    )
    expect(screen.getByText('Заблокируйте время, когда вы недоступны')).toBeInTheDocument()
  })

  it('renders existing blocks', () => {
    const blocks = [makeBlock()]
    render(
      <TimeBlockSheet open={true} onOpenChange={vi.fn()} date="2026-04-13" existingBlocks={blocks} />,
    )
    expect(screen.getByText('Заблокировано')).toBeInTheDocument()
    expect(screen.getByText('Обед')).toBeInTheDocument()
    expect(screen.getByText('Добавить ещё')).toBeInTheDocument()
  })

  it('shows delete button when onDelete provided', () => {
    const onDelete = vi.fn()
    const blocks = [makeBlock()]
    render(
      <TimeBlockSheet
        open={true}
        onOpenChange={vi.fn()}
        date="2026-04-13"
        existingBlocks={blocks}
        onDelete={onDelete}
      />,
    )
    expect(screen.getByLabelText('Удалить блокировку')).toBeInTheDocument()
  })

  it('calls onDelete when delete button clicked', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn()
    const blocks = [makeBlock({ id: 'tb-99' })]
    render(
      <TimeBlockSheet
        open={true}
        onOpenChange={vi.fn()}
        date="2026-04-13"
        existingBlocks={blocks}
        onDelete={onDelete}
      />,
    )
    await user.click(screen.getByLabelText('Удалить блокировку'))
    expect(onDelete).toHaveBeenCalledWith('tb-99')
  })

  it('renders create button', () => {
    render(
      <TimeBlockSheet open={true} onOpenChange={vi.fn()} date="2026-04-13" />,
    )
    expect(screen.getByRole('button', { name: 'Заблокировать' })).toBeInTheDocument()
  })
})
