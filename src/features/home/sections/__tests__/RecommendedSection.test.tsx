import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RecommendedSection } from '../RecommendedSection'

const mockMasters = [
  {
    id: '1',
    displayName: 'Анна Иванова',
    city: 'Екатеринбург',
    services: [{ id: 's1', title: 'Маникюр', price: 1500, active: true, durationMinutes: 60 }],
    averageRating: 4.9,
    reviewCount: 42,
    premium: false,
    featured: false,
    badges: [],
    onVacation: false,
    favoritesCount: 5,
  },
  {
    id: '2',
    displayName: 'Мария Петрова',
    city: 'Екатеринбург',
    services: [],
    averageRating: 4.7,
    reviewCount: 15,
    premium: true,
    featured: false,
    badges: [],
    onVacation: false,
    favoritesCount: 3,
  },
]

let mockData: typeof mockMasters | undefined = mockMasters
let mockIsLoading = false

vi.mock('@/hooks/useMasters', () => ({
  useMastersList: () => ({
    data: mockData,
    isLoading: mockIsLoading,
  }),
}))

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({
    selectedCity: { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
  }),
}))

vi.mock('@/components/shared/MobileCarousel', () => ({
  MobileCarousel: ({ children }: { children: React.ReactNode }) => <div data-testid="mobile-carousel">{children}</div>,
}))

vi.mock('@/features/home/sections/HomeMasterCard', () => ({
  HomeMasterCard: ({ master }: { master: { displayName: string } }) => (
    <div data-testid="master-card">{master.displayName}</div>
  ),
  HomeMasterCardSkeleton: () => <div data-testid="master-skeleton" />,
}))

vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

describe('RecommendedSection', () => {
  beforeEach(() => {
    mockData = mockMasters
    mockIsLoading = false
  })

  it('renders heading', () => {
    render(<RecommendedSection page={1} onPageChange={vi.fn()} totalPages={1} />)
    expect(screen.getByText('Рекомендуемые')).toBeInTheDocument()
  })

  it('renders master cards when data loaded', () => {
    render(<RecommendedSection page={1} onPageChange={vi.fn()} totalPages={1} />)
    expect(screen.getAllByTestId('master-card')).toHaveLength(2)
    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
  })

  it('renders "Все мастера" link when masters present', () => {
    render(<RecommendedSection page={1} onPageChange={vi.fn()} totalPages={1} />)
    const link = screen.getByText('Все мастера')
    expect(link.closest('a')).toHaveAttribute('href', '/masters')
  })

  it('renders skeletons when loading', () => {
    mockIsLoading = true
    mockData = undefined
    render(<RecommendedSection page={1} onPageChange={vi.fn()} totalPages={1} />)
    expect(screen.getAllByTestId('master-skeleton')).toHaveLength(3)
  })

  it('renders blurred placeholder cards + "Скоро" badge when no masters', () => {
    // New empty-state UX (vs. plain "Мастера скоро появятся" string): 3 generic
    // service-category cards, blurred + grayscale, with a "Скоро" pill next to
    // the heading. Doesn't expose master-name placeholders.
    mockData = []
    render(<RecommendedSection page={1} onPageChange={vi.fn()} totalPages={1} />)
    expect(screen.getByText('Скоро')).toBeInTheDocument()
    // Three category placeholders rendered; pick one to verify shape.
    expect(screen.getAllByText('Скоро здесь будут мастера')).toHaveLength(3)
  })
})
