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

  it('renders metadata items', () => {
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

  it('renders actions', () => {
    const onClick = vi.fn()
    render(
      <MobileDataCard
        title="Booking"
        actions={[{ label: 'Cancel', onClick, variant: 'destructive' }]}
      />,
    )
    fireEvent.click(screen.getByText('Cancel'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('handles onClick and has button role', () => {
    const onClick = vi.fn()
    render(<MobileDataCard title="Booking" onClick={onClick} />)
    const card = screen.getByRole('button')
    expect(card).toBeInTheDocument()
    fireEvent.click(card)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not have button role without onClick', () => {
    render(<MobileDataCard title="Booking" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('renders without optional props', () => {
    render(<MobileDataCard title="Minimal" />)
    expect(screen.getByText('Minimal')).toBeInTheDocument()
  })
})
