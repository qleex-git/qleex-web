import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/shared/MotionProvider', () => ({ useMotion: () => ({ motionOK: false }) }))
vi.mock('@/hooks/useSeenIds', () => ({ useSeenIds: () => ({ markSeen: vi.fn(), isSeen: () => false }) }))

import { HomeMasterCard } from '../HomeMasterCard'

const master = {
  id: 'm1',
  displayName: 'Анна Иванова',
  avatarUrl: null,
  city: 'Москва',
  averageRating: 4.8,
  reviewCount: 42,
  services: [{ id: 's1', title: 'Стрижка', price: 1500 }],
  badges: [],
  premium: false,
  featured: false,
  onVacation: false,
  favoritesCount: 0,
  profileType: 'INDIVIDUAL',
}

describe('HomeMasterCard', () => {
  it('renders master name', () => {
    render(<HomeMasterCard master={master as never} />)
    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
  })

  it('renders city', () => {
    render(<HomeMasterCard master={master as never} />)
    expect(screen.getByText(/Москва/)).toBeInTheDocument()
  })

  it('renders rating', () => {
    render(<HomeMasterCard master={master as never} />)
    expect(screen.getByText(/4.8/)).toBeInTheDocument()
  })

  it('renders the portfolio carousel when portfolioPreview exists', () => {
    const withPhotos = { ...master, portfolioPreview: ['https://cdn/p1.jpg', 'https://cdn/p2.jpg'] }
    render(<HomeMasterCard master={withPhotos as never} />)
    expect(screen.getByAltText('Анна Иванова — фото 1')).toBeInTheDocument()
    expect(screen.getByAltText('Анна Иванова — фото 2')).toBeInTheDocument()
  })
})
