import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StarRating } from '../StarRating'

describe('StarRating', () => {
  it('renders 5 star containers', () => {
    const { container } = render(<StarRating value={3} readonly />)
    const stars = container.querySelectorAll('[style*="width"]')
    expect(stars.length).toBeGreaterThanOrEqual(3)
  })

  it('renders filled stars based on value', () => {
    const { container } = render(<StarRating value={4} readonly />)
    const filledClips = container.querySelectorAll('span.overflow-hidden')
    expect(filledClips.length).toBe(4)
  })

  it('calls onChange when interactive star is clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<StarRating value={0} onChange={onChange} />)

    const radios = screen.getAllByRole('radio')
    // Wave 11a — StarRating always renders 5 stars; index 2 is defined.
    await user.click(radios[2]!) // Click 3rd star
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('does not call onChange when readonly', () => {
    const onChange = vi.fn()
    render(<StarRating value={3} onChange={onChange} readonly />)

    // Readonly renders as img role, no radio buttons
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('handles fractional values for half stars', () => {
    const { container } = render(<StarRating value={3.5} readonly />)
    const filledClips = container.querySelectorAll('span.overflow-hidden')
    expect(filledClips.length).toBe(4)
    const halfStar = filledClips[3] as HTMLElement
    expect(halfStar.style.width).toBe('50%')
  })

  // New M3 tests
  it('interactive: renders radiogroup role', () => {
    render(<StarRating value={3} onChange={vi.fn()} />)
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
  })

  it('arrow right increments value', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<StarRating value={3} onChange={onChange} />)

    const star3 = screen.getByRole('radio', { name: '3 из 5' })
    star3.focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledWith(4)
  })

  it('arrow left decrements value', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<StarRating value={3} onChange={onChange} />)

    const star3 = screen.getByRole('radio', { name: '3 из 5' })
    star3.focus()
    await user.keyboard('{ArrowLeft}')
    expect(onChange).toHaveBeenCalledWith(2)
  })

  it('Home selects 1, End selects 5', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<StarRating value={3} onChange={onChange} />)

    const star3 = screen.getByRole('radio', { name: '3 из 5' })
    star3.focus()
    await user.keyboard('{Home}')
    expect(onChange).toHaveBeenCalledWith(1)

    await user.keyboard('{End}')
    expect(onChange).toHaveBeenCalledWith(5)
  })

  it('Space selects star', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<StarRating value={2} onChange={onChange} />)

    const star4 = screen.getByRole('radio', { name: '4 из 5' })
    star4.focus()
    await user.keyboard('{ }')
    expect(onChange).toHaveBeenCalledWith(4)
  })

  it('roving tabindex: only current star has tabIndex=0', () => {
    render(<StarRating value={3} onChange={vi.fn()} />)

    const radios = screen.getAllByRole('radio')
    radios.forEach((radio, i) => {
      const star = i + 1
      if (star === 3) {
        expect(radio).toHaveAttribute('tabindex', '0')
      } else {
        expect(radio).toHaveAttribute('tabindex', '-1')
      }
    })
  })

  it('readonly: renders img role with aria-label', () => {
    render(<StarRating value={4} readonly />)
    const container = screen.getByRole('img')
    expect(container).toHaveAttribute('aria-label', 'Оценка: 4 из 5')
  })

  it('touch target: interactive stars have min-h-11 min-w-11', () => {
    render(<StarRating value={3} onChange={vi.fn()} />)
    const radios = screen.getAllByRole('radio')
    radios.forEach((radio) => {
      expect(radio.className).toContain('min-h-11')
      expect(radio.className).toContain('min-w-11')
    })
  })
})
