import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { PortfolioCarousel } from '../PortfolioCarousel'

// Mocks
let mockReduced = false
let mockSlow = false
let mockSaveData = false

vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: !mockReduced, reduced: mockReduced, slowConnection: mockSlow }),
}))
vi.mock('@/hooks/useConnection', () => ({
  useConnection: () => ({ slow: mockSlow, saveData: mockSaveData, effectiveType: '4g' }),
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('@/lib/utils', () => ({ cn: (...args: unknown[]) => args.filter(Boolean).join(' ') }))

// Mock embla-carousel-react
const mockScrollTo = vi.fn()
const mockScrollPrev = vi.fn()
const mockScrollNext = vi.fn()
const mockOn = vi.fn()
const mockOff = vi.fn()
const mockSelectedScrollSnap = vi.fn(() => 0)

vi.mock('embla-carousel-react', () => ({
  default: () => [
    (node: unknown) => node, // ref callback
    {
      selectedScrollSnap: mockSelectedScrollSnap,
      scrollTo: mockScrollTo,
      scrollPrev: mockScrollPrev,
      scrollNext: mockScrollNext,
      on: mockOn,
      off: mockOff,
    },
  ],
}))

// Mock ResponsiveSheet
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="responsive-sheet">{children}</div> : null,
}))

// Mock next/image — use only safe HTML img attributes
vi.mock('next/image', () => ({
  default: ({ src, alt, className, quality }: { src?: string; alt?: string; className?: string; quality?: number; [k: string]: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt ?? ''} className={className} data-quality={quality} />
  ),
}))

const makePhotos = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `photo-${i}`,
    url: `https://example.com/photo-${i}.jpg`,
    sortOrder: i,
    moderationStatus: 'APPROVED',
  }))

describe('PortfolioCarousel', () => {
  beforeEach(() => {
    mockReduced = false
    mockSlow = false
    mockSaveData = false
  })

  it('renders all photos as images', () => {
    const photos = makePhotos(3)
    const { container } = render(<PortfolioCarousel photos={photos} masterName="Test" />)
    const images = container.querySelectorAll('img')
    expect(images.length).toBeGreaterThanOrEqual(3)
  })

  it('dots match photo count', () => {
    const photos = makePhotos(4)
    render(<PortfolioCarousel photos={photos} />)
    const dots = screen.getAllByRole('tab')
    expect(dots).toHaveLength(4)
  })

  it('dots are buttons with aria-label', () => {
    const photos = makePhotos(3)
    render(<PortfolioCarousel photos={photos} />)
    const dots = screen.getAllByRole('tab')
    expect(dots[0]).toHaveAttribute('aria-label', 'Перейти к фото 1')
    expect(dots[2]).toHaveAttribute('aria-label', 'Перейти к фото 3')
  })

  it('nav arrows visible on desktop (have md:flex class)', () => {
    const photos = makePhotos(3)
    render(<PortfolioCarousel photos={photos} />)
    const prev = screen.getByLabelText('Предыдущее фото')
    const next = screen.getByLabelText('Следующее фото')
    expect(prev.className).toContain('md:flex')
    expect(next.className).toContain('md:flex')
  })

  it('aria-live counter present', () => {
    const photos = makePhotos(3)
    render(<PortfolioCarousel photos={photos} />)
    const counter = screen.getByText(/Фото 1 из 3/)
    expect(counter).toHaveAttribute('aria-live', 'polite')
  })

  it('1 photo: no dots, no arrows', () => {
    const photos = makePhotos(1)
    render(<PortfolioCarousel photos={photos} />)
    expect(screen.queryAllByRole('tab')).toHaveLength(0)
    expect(screen.queryByLabelText('Предыдущее фото')).toBeNull()
    expect(screen.queryByLabelText('Следующее фото')).toBeNull()
  })

  it('empty photos: nothing rendered', () => {
    const { container } = render(<PortfolioCarousel photos={[]} />)
    expect(container.innerHTML).toBe('')
  })

  it('reduced quality on slow connection', () => {
    mockSlow = true
    const photos = makePhotos(1)
    const { container } = render(<PortfolioCarousel photos={photos} />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('data-quality')).toBe('50')
  })

  it('fullscreen sheet opens on click', async () => {
    const user = userEvent.setup()
    const photos = makePhotos(3)
    render(<PortfolioCarousel photos={photos} masterId="m1" />)

    // Click first slide
    const slides = screen.getAllByRole('group')
    // Wave 11a — 3 photos → 3 slide groups; index 0 is defined.
    const button = slides[0]!.querySelector('button')!
    await user.click(button)

    expect(screen.getByTestId('portfolio-fullscreen')).toBeInTheDocument()
  })
})
