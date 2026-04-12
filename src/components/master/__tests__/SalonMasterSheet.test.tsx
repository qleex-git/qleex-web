import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? React.createElement('div', { 'data-testid': 'sheet' },
      React.createElement('h2', null, title),
      children,
    ) : null,
}))

vi.mock('@/components/ui/AvatarUpload', () => ({
  AvatarUpload: () => React.createElement('div', { 'data-testid': 'avatar-upload' }),
}))

import { SalonMasterSheet } from '../SalonMasterSheet'

describe('SalonMasterSheet', () => {
  it('renders nothing when closed', () => {
    render(<SalonMasterSheet open={false} onOpenChange={vi.fn()} master={null} onSave={vi.fn()} isPending={false} />)
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('shows "Новый мастер" title when master is null', () => {
    render(<SalonMasterSheet open={true} onOpenChange={vi.fn()} master={null} onSave={vi.fn()} isPending={false} />)
    expect(screen.getByText(/Новый мастер/i)).toBeInTheDocument()
  })

  it('shows "Редактировать" title when master exists', () => {
    const master = { id: 'sm1', displayName: 'Анна', avatarUrl: null, bio: '' }
    render(<SalonMasterSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={vi.fn()} isPending={false} />)
    expect(screen.getByText(/Редактировать/i)).toBeInTheDocument()
  })

  it('pre-fills displayName from master prop', () => {
    const master = { id: 'sm1', displayName: 'Анна', avatarUrl: null, bio: 'Парикмахер' }
    render(<SalonMasterSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={vi.fn()} isPending={false} />)
    expect(screen.getByDisplayValue('Анна')).toBeInTheDocument()
  })

  it('submit button disabled when isPending', () => {
    render(<SalonMasterSheet open={true} onOpenChange={vi.fn()} master={null} onSave={vi.fn()} isPending={true} />)
    const btn = screen.getByRole('button', { name: /Сохраняем|Добавить|Сохранить/i })
    expect(btn).toBeDisabled()
  })
})
