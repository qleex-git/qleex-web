import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { NewMastersSection } from '../NewMastersSection'
import type { MasterProfileSummary } from '@/types/api'

vi.mock('@/hooks/useMasters', () => ({
  useMastersList: () => ({ data: undefined, isLoading: false }),
}))

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({
    selectedCity: { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
  }),
}))

vi.mock('@/components/shared/MobileCarousel', () => ({
  MobileCarousel: ({ children }: { children: React.ReactNode }) => <div data-testid="mobile-carousel">{children}</div>,
}))

vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

const makeMaster = (id: string, name: string, slug?: string): MasterProfileSummary => ({
  id,
  displayName: name,
  city: 'Екатеринбург',
  services: [{ id: 's1', title: 'Стрижка', price: 1000, active: true, durationMinutes: 30 }],
  averageRating: 5.0,
  reviewCount: 0,
  premium: false,
  featured: false,
  badges: [],
  onVacation: false,
  favoritesCount: 0,
  profileType: 'INDIVIDUAL',
  slug,
} as unknown as MasterProfileSummary)

describe('NewMastersSection', () => {
  it('renders heading', () => {
    render(<NewMastersSection masters={[]} />)
    expect(screen.getByText('Новые мастера')).toBeInTheDocument()
  })

  it('renders blurred placeholder cards + "Скоро" badge when no masters', () => {
    // New empty-state UX (consistent across Recommended / NewMasters /
    // Collections): blurred service-category cards instead of a plain
    // "Совсем скоро здесь появятся мастера" sentence.
    render(<NewMastersSection masters={[]} mastersLoading={false} />)
    expect(screen.getByText('Скоро')).toBeInTheDocument()
    expect(screen.getAllByText('Скоро здесь будут мастера').length).toBeGreaterThanOrEqual(1)
  })

  it('renders master cards when masters are provided', () => {
    const masters = [makeMaster('1', 'Ольга'), makeMaster('2', 'Дарья')]
    render(<NewMastersSection masters={masters} mastersLoading={false} />)
    expect(screen.getByText('Ольга')).toBeInTheDocument()
    expect(screen.getByText('Дарья')).toBeInTheDocument()
  })

  it('renders NEW badge on each card', () => {
    const masters = [makeMaster('1', 'Ольга')]
    render(<NewMastersSection masters={masters} mastersLoading={false} />)
    expect(screen.getByText('NEW')).toBeInTheDocument()
  })

  it('links to slug URL when slug is present', () => {
    const masters = [makeMaster('1', 'Ольга', 'olga')]
    render(<NewMastersSection masters={masters} mastersLoading={false} />)
    const link = screen.getByText('Ольга').closest('a')
    expect(link).toHaveAttribute('href', '/m/olga')
  })

  it('links to id URL when slug is absent', () => {
    const masters = [makeMaster('1', 'Ольга')]
    render(<NewMastersSection masters={masters} mastersLoading={false} />)
    const link = screen.getByText('Ольга').closest('a')
    expect(link).toHaveAttribute('href', '/masters/1')
  })

  it('renders the portfolio carousel (not the avatar) when portfolioPreview exists', () => {
    const master = {
      ...makeMaster('1', 'Ольга'),
      avatarUrl: 'https://cdn/avatar.jpg',
      portfolioPreview: ['https://cdn/p1.jpg', 'https://cdn/p2.jpg'],
    } as unknown as MasterProfileSummary
    render(<NewMastersSection masters={[master]} mastersLoading={false} />)
    // One <img> per portfolio slide, alt derived from the master name.
    expect(screen.getByAltText('Ольга — фото 1')).toBeInTheDocument()
    expect(screen.getByAltText('Ольга — фото 2')).toBeInTheDocument()
    // The avatar image must NOT render when portfolio photos are present.
    expect(screen.queryByAltText('Ольга')).not.toBeInTheDocument()
  })

  it('falls back to the avatar when there are no portfolio photos', () => {
    const master = {
      ...makeMaster('1', 'Ольга'),
      avatarUrl: 'https://cdn/avatar.jpg',
    } as unknown as MasterProfileSummary
    render(<NewMastersSection masters={[master]} mastersLoading={false} />)
    expect(screen.getByAltText('Ольга')).toBeInTheDocument()
    expect(screen.queryByAltText('Ольга — фото 1')).not.toBeInTheDocument()
  })
})
