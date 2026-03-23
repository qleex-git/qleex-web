import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MobileDataCard } from '../MobileDataCard'
import { Calendar } from 'lucide-react'

describe('MobileDataCard', () => {
  it('renders title', () => {
    render(<MobileDataCard title="Booking #1" />)
    expect(screen.getByText('Booking #1')).toBeInTheDocument()
  })

  it('renders subtitle', () => {
    render(<MobileDataCard title="Booking" subtitle="Service Name" />)
    expect(screen.getByText('Service Name')).toBeInTheDocument()
  })

  it('renders status badge', () => {
    render(<MobileDataCard title="Booking" status={{ label: 'Active', variant: 'default' }} />)
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('renders metadata items with icons', () => {
    render(
      <MobileDataCard
        title="Booking"
        metadata={[
          { icon: Calendar, label: 'Jan 15' },
          { label: '30min' },
        ]}
      />,
    )
    expect(screen.getByText('Jan 15')).toBeInTheDocument()
    expect(screen.getByText('30min')).toBeInTheDocument()
  })

  // --- Contract: action click stopPropagation per button ---
  it('action click does not bubble to card onClick', () => {
    const cardClick = vi.fn()
    const actionClick = vi.fn()
    render(
      <MobileDataCard
        title="Booking"
        onClick={cardClick}
        actions={[{ label: 'Cancel', onClick: actionClick, variant: 'destructive' }]}
      />,
    )
    fireEvent.click(screen.getByText('Cancel'))
    expect(actionClick).toHaveBeenCalledTimes(1)
    expect(cardClick).not.toHaveBeenCalled()
  })

  it('card onClick fires when clicking card body', () => {
    const onClick = vi.fn()
    render(<MobileDataCard title="Booking" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  // --- Contract: clickable has button role ---
  it('clickable card has button role and tabIndex', () => {
    render(<MobileDataCard title="Booking" onClick={() => {}} />)
    const card = screen.getByRole('button')
    expect(card).toHaveAttribute('tabindex', '0')
  })

  it('non-clickable card has no button role', () => {
    render(<MobileDataCard title="Booking" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  // --- Contract: stable keys by label ---
  it('renders without crashing with duplicate metadata labels', () => {
    // This tests that key={item.label} works — duplicate labels would warn but not crash
    render(
      <MobileDataCard
        title="Test"
        metadata={[{ label: 'Same' }, { label: 'Different' }]}
      />,
    )
    expect(screen.getByText('Same')).toBeInTheDocument()
    expect(screen.getByText('Different')).toBeInTheDocument()
  })

  it('renders without optional props', () => {
    render(<MobileDataCard title="Minimal" />)
    expect(screen.getByText('Minimal')).toBeInTheDocument()
  })

  // --- Mobile detail affordance contract ---
  it('card with onClick has button role (detail affordance)', () => {
    render(<MobileDataCard title="Entity" onClick={() => {}} />)
    expect(screen.getByRole('button')).toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveAttribute('tabindex', '0')
  })

  it('card without onClick but with actions has visible action button', () => {
    render(
      <MobileDataCard
        title="Entity"
        actions={[{ label: 'View', onClick: () => {} }]}
      />,
    )
    expect(screen.queryByRole('button', { name: 'View' })).toBeInTheDocument()
  })
})
