import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PageContainer } from '../PageContainer'

describe('PageContainer', () => {
  it('renders children', () => {
    render(<PageContainer>Content</PageContainer>)
    expect(screen.getByText('Content')).toBeInTheDocument()
  })

  it('applies narrow variant', () => {
    const { container } = render(<PageContainer variant="narrow">Test</PageContainer>)
    expect(container.firstChild).toHaveClass('max-w-lg')
  })

  it('applies standard variant', () => {
    const { container } = render(<PageContainer variant="standard">Test</PageContainer>)
    expect(container.firstChild).toHaveClass('max-w-3xl')
  })

  it('applies wide variant by default', () => {
    const { container } = render(<PageContainer>Test</PageContainer>)
    expect(container.firstChild).toHaveClass('max-w-5xl')
  })

  it('applies full variant', () => {
    const { container } = render(<PageContainer variant="full">Test</PageContainer>)
    expect(container.firstChild).toHaveClass('max-w-6xl')
  })

  it('merges className', () => {
    const { container } = render(<PageContainer className="custom-class">Test</PageContainer>)
    expect(container.firstChild).toHaveClass('custom-class')
  })

  it('renders as main element when as="main"', () => {
    render(<PageContainer as="main" id="main-content">Test</PageContainer>)
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })
})
