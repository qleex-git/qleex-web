import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import type { MasterProfileSummary } from '@/types/api'
import { MasterCard } from '../MasterCard'

const master: MasterProfileSummary = {
  id: 'm1',
  displayName: 'Мария Петрова',
  bio: 'Опыт 5 лет',
  city: 'Екатеринбург',
  reviewCount: 0,
  premium: false,
  featured: false,
  services: [
    { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true },
    { id: 's2', title: 'Педикюр', price: 2000, durationMinutes: 90, active: true },
    { id: 's3', title: 'Наращивание', price: 3000, durationMinutes: 120, active: true },
    { id: 's4', title: 'Дизайн', price: 500, durationMinutes: 30, active: true },
    { id: 's5', title: 'Скрытая', price: 1000, durationMinutes: 45, active: false },
  ],
}

describe('MasterCard', () => {
  it('renders display name', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Мария Петрова')).toBeInTheDocument()
  })

  it('renders bio', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Опыт 5 лет')).toBeInTheDocument()
  })

  it('renders minimum price', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('от 500 ₽')).toBeInTheDocument()
  })

  it('renders up to 3 active service badges + overflow', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('Педикюр')).toBeInTheDocument()
    expect(screen.getByText('Наращивание')).toBeInTheDocument()
    // 4th active service should show +1 overflow
    expect(screen.getByText('+1')).toBeInTheDocument()
    // Inactive service should not appear
    expect(screen.queryByText('Скрытая')).not.toBeInTheDocument()
  })

  it('renders avatar initials', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('МП')).toBeInTheDocument()
  })

  it('links to master page', () => {
    render(<MasterCard master={master} />)
    const links = screen.getAllByRole('link')
    const masterLinks = links.filter(l => l.getAttribute('href') === '/masters/m1')
    expect(masterLinks.length).toBeGreaterThan(0)
  })

  it('renders Premium badge when premium is true', () => {
    render(<MasterCard master={{ ...master, premium: true }} />)
    expect(screen.getByText('Premium')).toBeInTheDocument()
  })

  it('does not render Premium badge when premium is false', () => {
    render(<MasterCard master={{ ...master, premium: false }} />)
    expect(screen.queryByText('Premium')).not.toBeInTheDocument()
  })

  it('renders Рекомендуем badge when featured', () => {
    render(<MasterCard master={master} featured />)
    expect(screen.getByText('Рекомендуем')).toBeInTheDocument()
  })

  it('does not render Рекомендуем badge by default', () => {
    render(<MasterCard master={master} />)
    expect(screen.queryByText('Рекомендуем')).not.toBeInTheDocument()
  })
})
