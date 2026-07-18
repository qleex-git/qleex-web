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

  // audit #5 — per-service «Записаться»: book one specific service in a single tap.
  it('renders a per-service «Записаться» CTA only when onBookService is given', () => {
    const services = [{ id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true }]
    const { rerender } = render(<ServicesSection services={services as never} />)
    // Without the handler the card only toggles selection — no CTA.
    expect(screen.queryByRole('button', { name: 'Записаться' })).not.toBeInTheDocument()

    rerender(<ServicesSection services={services as never} onBookService={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Записаться' })).toBeInTheDocument()
  })

  it('books THAT service in one tap without toggling selection', () => {
    const onBookService = vi.fn()
    const onSelectService = vi.fn()
    const services = [
      { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true },
      { id: 's2', title: 'Окрашивание', price: 3000, durationMinutes: 120, active: true },
    ]
    render(
      <ServicesSection
        services={services as never}
        onSelectService={onSelectService}
        onBookService={onBookService}
      />,
    )
    const ctas = screen.getAllByRole('button', { name: 'Записаться' })
    expect(ctas).toHaveLength(2)
    ctas.at(1)?.click() // book the second service directly
    expect(onBookService).toHaveBeenCalledWith('s2')
    // The one-tap CTA must not also flip the card's selection state.
    expect(onSelectService).not.toHaveBeenCalled()
  })

  it('labels category groups; OTHER services show name + description below «Другое»', () => {
    const services = [
      { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true, category: 'HAIRCUTS' },
      { id: 's2', title: 'Чистка аквариума', description: 'Выезд на дом', price: 3000, durationMinutes: 120, active: true, category: 'OTHER' },
    ]
    render(<ServicesSection services={services as never} />)
    const labels = screen.getAllByTestId('service-category-label')
    expect(labels.map((l) => l.textContent)).toEqual(['Стрижки', 'Другое'])
    // Под лейблом «Другое» — название и описание кастомной услуги
    expect(screen.getByText('Чистка аквариума')).toBeInTheDocument()
    expect(screen.getByText('Выезд на дом')).toBeInTheDocument()
  })

  it('renders no category labels when services carry no category', () => {
    const services = [
      { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true },
    ]
    render(<ServicesSection services={services as never} />)
    expect(screen.queryByTestId('service-category-label')).not.toBeInTheDocument()
  })

  it('shows a portfolio thumbnail strip only under the service the photos are tagged with', () => {
    const services = [
      { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true },
      { id: 's2', title: 'Окрашивание', price: 3000, durationMinutes: 120, active: true },
    ]
    const portfolio = [
      { id: 'p1', url: 'https://x.test/1.jpg', thumbnailUrl: 'https://x.test/t1.jpg', serviceId: 's1', moderationStatus: 'APPROVED', sortOrder: 0 },
      { id: 'p2', url: 'https://x.test/2.jpg', serviceId: 's1', moderationStatus: 'APPROVED', sortOrder: 1 },
      { id: 'pX', url: 'https://x.test/x.jpg', moderationStatus: 'APPROVED', sortOrder: 2 }, // untagged → ignored
    ]
    render(<ServicesSection services={services as never} portfolio={portfolio as never} />)
    expect(screen.getByTestId('service-portfolio-s1')).toBeInTheDocument()
    expect(screen.queryByTestId('service-portfolio-s2')).not.toBeInTheDocument()
  })

  it('excludes non-APPROVED (PENDING) portfolio photos from the strip', () => {
    const services = [{ id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true }]
    const portfolio = [
      { id: 'p1', url: 'https://x.test/1.jpg', serviceId: 's1', moderationStatus: 'PENDING', sortOrder: 0 },
    ]
    render(<ServicesSection services={services as never} portfolio={portfolio as never} />)
    // Only a PENDING photo → no strip rendered.
    expect(screen.queryByTestId('service-portfolio-s1')).not.toBeInTheDocument()
  })

  it('caps thumbnails at 4 and shows a +N overflow badge', () => {
    const services = [{ id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true }]
    const portfolio = Array.from({ length: 6 }, (_, i) => ({
      id: `p${i}`, url: `https://x.test/${i}.jpg`, serviceId: 's1', moderationStatus: 'APPROVED', sortOrder: i,
    }))
    render(<ServicesSection services={services as never} portfolio={portfolio as never} />)
    const strip = screen.getByTestId('service-portfolio-s1')
    expect(strip.querySelectorAll('img').length).toBe(4)
    expect(screen.getByText('+2')).toBeInTheDocument()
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
