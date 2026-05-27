import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { InstagramLogo, TikTokLogo } from '../SocialLogos'

describe('SocialLogos', () => {
  it('InstagramLogo renders an SVG with the given size', () => {
    const { container } = render(<InstagramLogo size={20} />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute('width', '20')
    expect(svg).toHaveAttribute('height', '20')
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
  })

  it('InstagramLogo defaults size to 14 when not provided', () => {
    const { container } = render(<InstagramLogo />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('width', '14')
  })

  it('InstagramLogo accepts a className', () => {
    const { container } = render(<InstagramLogo className="text-pink-500" />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('class') ?? '').toContain('text-pink-500')
  })

  it('TikTokLogo renders an SVG with the given size', () => {
    const { container } = render(<TikTokLogo size={32} />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('width', '32')
    expect(svg).toHaveAttribute('height', '32')
  })

  it('TikTokLogo defaults size to 14', () => {
    const { container } = render(<TikTokLogo />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('width', '14')
  })

  it('Both components use fill="currentColor" so they inherit the parent text colour', () => {
    const { container: ig } = render(<InstagramLogo />)
    const { container: tt } = render(<TikTokLogo />)
    expect(ig.querySelector('svg')).toHaveAttribute('fill', 'currentColor')
    expect(tt.querySelector('svg')).toHaveAttribute('fill', 'currentColor')
  })
})
