/**
 * W8 — Finishing touches: smoke tests for remaining shared components.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { GlassContainer } from '../GlassContainer'
import { GradientText } from '../GradientText'
import { ErrorState } from '../ErrorState'
import { VariantSelector } from '../VariantSelector'
import { TicketStatusBadge } from '../TicketStatusBadge'
import { CityEmptyState } from '../CityEmptyState'

describe('GlassContainer', () => {
  it('renders children with glass styling', () => {
    render(<GlassContainer><span>Content</span></GlassContainer>)
    expect(screen.getByText('Content')).toBeInTheDocument()
  })
})

describe('GradientText', () => {
  it('renders text with gradient', () => {
    render(<GradientText>Qleex</GradientText>)
    expect(screen.getByText('Qleex')).toBeInTheDocument()
  })

  it('renders as custom element', () => {
    render(<GradientText as="h1">Title</GradientText>)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Title')
  })
})

describe('ErrorState', () => {
  it('renders error title', () => {
    render(<ErrorState title="Something went wrong" />)
    expect(screen.getByText('Something went wrong')).toBeInTheDocument()
  })

  it('renders retry button when retryAction provided', () => {
    const retry = vi.fn()
    render(<ErrorState title="Error" retryAction={retry} retryLabel="Retry" />)
    const btn = screen.getByText('Retry')
    fireEvent.click(btn)
    expect(retry).toHaveBeenCalled()
  })

  it('renders description when provided', () => {
    render(<ErrorState title="Error" description="Try again later" />)
    expect(screen.getByText('Try again later')).toBeInTheDocument()
  })
})

describe('VariantSelector', () => {
  it('renders variant options', () => {
    const variants = [
      { id: 'v1', name: 'Standard', price: 1500, durationMinutes: 60 },
      { id: 'v2', name: 'Premium', price: 3000, durationMinutes: 90 },
    ]
    render(<VariantSelector variants={variants as never} selected={null} onSelect={vi.fn()} />)
    expect(screen.getByText('Standard')).toBeInTheDocument()
    expect(screen.getByText('Premium')).toBeInTheDocument()
  })

  it('calls onSelect when variant clicked', () => {
    const onSelect = vi.fn()
    const variants = [{ id: 'v1', name: 'Standard', price: 1500, durationMinutes: 60 }]
    render(<VariantSelector variants={variants as never} selected={null} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('Standard'))
    expect(onSelect).toHaveBeenCalled()
  })
})

describe('TicketStatusBadge', () => {
  it('renders OPEN status', () => {
    render(<TicketStatusBadge status="OPEN" />)
    expect(screen.getByText(/Открыт/i)).toBeInTheDocument()
  })

  it('renders RESOLVED status', () => {
    render(<TicketStatusBadge status="RESOLVED" />)
    expect(screen.getByText(/Решён/i)).toBeInTheDocument()
  })

  it('renders CLOSED status', () => {
    render(<TicketStatusBadge status="CLOSED" />)
    expect(screen.getByText(/Закрыт/i)).toBeInTheDocument()
  })
})

describe('CityEmptyState', () => {
  it('renders city name and empty message', () => {
    render(<CityEmptyState reason="no_supply" cityName="Казань" />)
    const text = document.body.textContent ?? ''
    expect(text).toContain('Казань')
  })

  it('renders browse-all button when handler provided', () => {
    const onBrowse = vi.fn()
    render(<CityEmptyState reason="no_supply" cityName="Казань" onBrowseAll={onBrowse} />)
    const btn = screen.getAllByRole('button').find(b => /все|друг|показ/i.test(b.textContent ?? ''))
    expect(btn).toBeDefined()
  })
})
