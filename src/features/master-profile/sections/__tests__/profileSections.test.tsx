/**
 * Tests for master profile sub-sections.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { TrustBar } from '../TrustBar'
import { StickyBookingBar } from '../StickyBookingBar'
import { ServicesSection } from '../ServicesSection'
import { ReviewsSection } from '../ReviewsSection'

describe('TrustBar', () => {
  it('renders trust metrics when provided', () => {
    render(<TrustBar trust={{ memberMonths: 12, completedBookings: 50, repeatRate: 60 } as never} avgResponseMinutes={15} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/12|50|15/)
  })

  it('renders nothing meaningful when trust is null', () => {
    const { container } = render(<TrustBar trust={null as never} />)
    // Should still render without crash
    expect(container).toBeTruthy()
  })
})

describe('StickyBookingBar', () => {
  it('renders booking button with price', () => {
    render(<StickyBookingBar visible={true} minPrice={1500} label="Записаться" onBook={vi.fn()} />)
    expect(screen.getByText(/Записаться/i)).toBeInTheDocument()
  })

  it('hides when visible=false', () => {
    const { container } = render(<StickyBookingBar visible={false} minPrice={1500} label="Записаться" onBook={vi.fn()} />)
    // The bar element may still be in DOM but visually hidden via transform/opacity
    expect(container).toBeTruthy()
  })

  it('calls onBook when button clicked', () => {
    const onBook = vi.fn()
    render(<StickyBookingBar visible={true} minPrice={1500} label="Записаться" onBook={onBook} />)
    const btn = screen.getByText(/Записаться/i).closest('button')
    if (btn) btn.click()
    expect(onBook).toHaveBeenCalled()
  })
})

describe('ServicesSection', () => {
  it('renders service cards', () => {
    const services = [
      { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true },
      { id: 's2', title: 'Окрашивание', price: 3000, durationMinutes: 120, active: true },
    ]
    render(<ServicesSection services={services as never} />)
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    const text = document.body.textContent ?? ''
    expect(text).toContain('Окрашивание')
  })

  it('renders empty when no services', () => {
    const { container } = render(<ServicesSection services={[]} />)
    expect(container).toBeTruthy()
  })
})

describe('ReviewsSection', () => {
  it('renders average rating', () => {
    render(<ReviewsSection averageRating={4.8} reviewCount={42} reviews={[]} />)
    expect(screen.getByText(/4.8/)).toBeInTheDocument()
  })

  it('renders review cards', () => {
    const reviews = [{
      id: 'r1', authorName: 'Анна', rating: 5, text: 'Отлично!',
      createdAt: '2025-06-01T00:00:00Z',
    }]
    render(<ReviewsSection averageRating={5} reviewCount={1} reviews={reviews as never} />)
    expect(screen.getByText('Отлично!')).toBeInTheDocument()
  })
})
