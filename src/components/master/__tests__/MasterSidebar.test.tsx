import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
// next/navigation is already mocked globally in setup.tsx
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ logout: vi.fn() }),
}))

import { MasterSidebar } from '../MasterSidebar'

describe('MasterSidebar', () => {
  it('renders all nav items', () => {
    render(<MasterSidebar />)

    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
    expect(screen.getByText('Услуги')).toBeInTheDocument()
    expect(screen.getByText('Расписание')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    expect(screen.getByText('Подписка')).toBeInTheDocument()
    expect(screen.getByText('Салон')).toBeInTheDocument()
  })

  it('renders "Выйти" button', () => {
    render(<MasterSidebar />)

    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })

  it('renders "Qleex" logo text and "Мастер" label', () => {
    render(<MasterSidebar />)

    expect(screen.getByText('Qleex')).toBeInTheDocument()
    expect(screen.getByText('Мастер')).toBeInTheDocument()
  })
})
