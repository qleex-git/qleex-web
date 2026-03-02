import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import HomePage from '../page'

describe('HomePage', () => {
  it('renders hero heading', () => {
    render(<HomePage />)
    expect(screen.getByText('за 30 секунд')).toBeInTheDocument()
    expect(screen.getByText(/Запись к мастеру/)).toBeInTheDocument()
  })

  it('renders CTA button linking to /masters', () => {
    render(<HomePage />)
    const link = screen.getByRole('link', { name: /Найти мастера/ })
    expect(link).toHaveAttribute('href', '/masters')
  })

  it('renders feature cards', () => {
    render(<HomePage />)
    expect(screen.getByText('Мгновенная запись')).toBeInTheDocument()
    expect(screen.getByText('Проверенные мастера')).toBeInTheDocument()
  })
})
