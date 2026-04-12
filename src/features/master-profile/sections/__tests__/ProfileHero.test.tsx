import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { ProfileHero } from '../ProfileHero'

const baseProps = {
  displayName: 'Анна Иванова',
  avatarUrl: null,
  city: 'Москва',
  address: 'ул. Тверская, 15',
  bio: 'Парикмахер-стилист',
  averageRating: 4.8,
  reviewCount: 42,
  badges: [],
}

describe('ProfileHero', () => {
  it('renders master display name', () => {
    render(<ProfileHero {...baseProps as never} />)
    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
  })

  it('renders address in DOM', () => {
    render(<ProfileHero {...baseProps as never} />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('Тверская')
  })

  it('renders bio', () => {
    render(<ProfileHero {...baseProps as never} />)
    expect(screen.getByText(/Парикмахер-стилист/)).toBeInTheDocument()
  })

  it('renders average rating', () => {
    render(<ProfileHero {...baseProps as never} />)
    expect(screen.getByText(/4.8/)).toBeInTheDocument()
  })

  it('renders initials when no avatar', () => {
    render(<ProfileHero {...baseProps as never} />)
    expect(screen.getByText('АИ')).toBeInTheDocument()
  })
})
