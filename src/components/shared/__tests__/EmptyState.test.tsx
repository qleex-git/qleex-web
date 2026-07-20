import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { EmptyState } from '../EmptyState'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

const Icon = () => React.createElement('svg', { 'data-testid': 'icon' })

describe('EmptyState', () => {
  // `size="compact"` here (and in the action-free test below) is not incidental:
  // the props type requires `default`-size empty states to carry an action, so an
  // action-free render must declare itself as a non-prominent size.
  it('renders icon, title, description', () => {
    render(
      <EmptyState
        size="compact"
        icon={<Icon />}
        title="Ничего нет"
        description="Описание пустого состояния"
      />,
    )
    expect(screen.getByTestId('icon')).toBeInTheDocument()
    expect(screen.getByText('Ничего нет')).toBeInTheDocument()
    expect(screen.getByText('Описание пустого состояния')).toBeInTheDocument()
  })

  it('renders primary action button with correct href', () => {
    render(
      <EmptyState
        icon={<Icon />}
        title="Пусто"
        primaryAction={{ label: 'Добавить', href: '/add' }}
      />,
    )
    const link = screen.getByText('Добавить').closest('a')
    expect(link).toHaveAttribute('href', '/add')
  })

  it('renders without optional description and actions', () => {
    render(<EmptyState size="inline" icon={<Icon />} title="Пусто" />)
    expect(screen.getByText('Пусто')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('renders compact size with smaller padding', () => {
    const { container } = render(
      <EmptyState icon={<Icon />} title="Пусто" size="compact" />,
    )
    expect(container.firstChild).toHaveClass('py-6')
  })

  it('calls onClick when action has onClick handler', () => {
    const onClick = vi.fn()
    render(
      <EmptyState
        icon={<Icon />}
        title="Пусто"
        primaryAction={{ label: 'Нажми', onClick }}
      />,
    )
    fireEvent.click(screen.getByText('Нажми'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('renders both primary and secondary actions', () => {
    render(
      <EmptyState
        icon={<Icon />}
        title="Пусто"
        primaryAction={{ label: 'Основное', href: '/main' }}
        secondaryAction={{ label: 'Другое', onClick: vi.fn() }}
      />,
    )
    expect(screen.getByText('Основное')).toBeInTheDocument()
    expect(screen.getByText('Другое')).toBeInTheDocument()
  })
})
