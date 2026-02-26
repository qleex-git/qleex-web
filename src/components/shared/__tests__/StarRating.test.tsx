import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StarRating } from '../StarRating'

describe('StarRating', () => {
  it('renders 5 star containers', () => {
    const { container } = render(<StarRating value={3} readonly />)
    // Each star is a <span> with relative class containing Star SVGs
    const stars = container.querySelectorAll('span.relative')
    expect(stars.length).toBe(5)
  })

  it('renders filled stars based on value', () => {
    const { container } = render(<StarRating value={4} readonly />)
    // Should have 4 filled clip spans (overflow-hidden) and 1 empty
    const filledClips = container.querySelectorAll('span.overflow-hidden')
    expect(filledClips.length).toBe(4)
  })

  it('calls onChange when interactive star is clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { container } = render(<StarRating value={0} onChange={onChange} />)

    const stars = container.querySelectorAll('span.relative')
    await user.click(stars[2]) // Click 3rd star
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('does not call onChange when readonly', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { container } = render(<StarRating value={3} onChange={onChange} readonly />)

    const stars = container.querySelectorAll('span.relative')
    await user.click(stars[0])
    expect(onChange).not.toHaveBeenCalled()
  })

  it('handles fractional values for half stars', () => {
    const { container } = render(<StarRating value={3.5} readonly />)
    const filledClips = container.querySelectorAll('span.overflow-hidden')
    // 3 full + 1 half = 4 clips
    expect(filledClips.length).toBe(4)
    // The 4th clip should be 50% width
    const halfStar = filledClips[3] as HTMLElement
    expect(halfStar.style.width).toBe('50%')
  })
})
