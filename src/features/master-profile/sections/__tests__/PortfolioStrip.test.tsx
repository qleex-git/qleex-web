import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { PortfolioStrip } from '../PortfolioStrip'
import type { PortfolioPhoto } from '@/types/api'

vi.mock('embla-carousel-react', () => ({
  default: () => [
    (node: unknown) => node,
    {
      selectedScrollSnap: vi.fn(() => 0),
      scrollTo: vi.fn(),
      scrollPrev: vi.fn(),
      scrollNext: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
    },
  ],
}))

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="responsive-sheet">{children}</div> : null,
}))

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

function makePhoto(id: string): PortfolioPhoto {
  return {
    id,
    url: `https://example.com/photo-${id}.jpg`,
    sortOrder: Number(id),
    moderationStatus: 'APPROVED',
  } as PortfolioPhoto
}

describe('PortfolioStrip', () => {
  it('returns null when photos array is empty', () => {
    const { container } = render(<PortfolioStrip photos={[]} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders label and photo count', () => {
    const photos = [makePhoto('1'), makePhoto('2'), makePhoto('3')]
    render(<PortfolioStrip photos={photos} masterName="Анна" />)
    expect(screen.getByText('Примеры работ')).toBeInTheDocument()
    expect(screen.getByText('3 фото')).toBeInTheDocument()
  })

  it('renders images with correct alt text', () => {
    const photos = [makePhoto('1')]
    render(<PortfolioStrip photos={photos} masterName="Анна" />)
    expect(screen.getByAltText('Работа Анна 1')).toBeInTheDocument()
  })

  it('renders fallback alt text when masterName is absent', () => {
    const photos = [makePhoto('1')]
    render(<PortfolioStrip photos={photos} />)
    expect(screen.getByAltText('Фото 1')).toBeInTheDocument()
  })

  it('opens fullscreen viewer on photo click', async () => {
    const user = userEvent.setup()
    const photos = [makePhoto('1'), makePhoto('2')]
    render(<PortfolioStrip photos={photos} masterName="Анна" masterId="m1" />)

    expect(screen.queryByTestId('responsive-sheet')).not.toBeInTheDocument()

    const buttons = screen.getAllByRole('button')
    const photoButton = buttons.find(b => b.querySelector('img'))!
    await user.click(photoButton)

    expect(screen.getByTestId('responsive-sheet')).toBeInTheDocument()
  })
})
