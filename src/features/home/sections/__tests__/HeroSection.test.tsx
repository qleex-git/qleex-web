import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HeroSection } from '../HeroSection'

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({
    selectedCity: { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
    setCity: vi.fn(),
  }),
  FALLBACK_CITIES: [
    { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
  ],
}))

vi.mock('@/hooks/useCities', () => ({
  useCities: () => ({
    data: [{ id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true }],
  }),
}))

vi.mock('@/components/shared/GradientText', () => ({
  GradientText: ({ children }: { children: React.ReactNode }) => <span data-testid="gradient-text">{children}</span>,
}))

vi.mock('@/components/shared/CitySheet', () => ({
  CityPicker: ({ children }: { children: React.ReactNode }) => <div data-testid="city-picker">{children}</div>,
}))

vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

const noopFadeIn = () => ({})

function renderHero(overrides: Partial<React.ComponentProps<typeof HeroSection>> = {}) {
  const defaults = {
    isAuthenticated: false,
    searchService: '',
    searchCity: '',
    onSearchServiceChange: vi.fn(),
    onSearchCityChange: vi.fn(),
    onSearch: vi.fn(),
    fadeIn: noopFadeIn,
  }
  return render(<HeroSection {...defaults} {...overrides} />)
}

describe('HeroSection', () => {
  it('renders without crash', () => {
    renderHero()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('renders headline and CTA link', () => {
    renderHero()
    expect(screen.getByText('Найти мастера')).toBeInTheDocument()
    expect(screen.getByText('Найти мастера').closest('a')).toHaveAttribute('href', '/masters')
  })

  it('renders search button and calls onSearch when clicked', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    renderHero({ onSearch })

    const searchBtn = screen.getByRole('button', { name: 'Поиск' })
    expect(searchBtn).toBeInTheDocument()
    await user.click(searchBtn)
    expect(onSearch).toHaveBeenCalledTimes(1)
  })

  it('shows Telegram CTA when authenticated', () => {
    renderHero({ isAuthenticated: true })
    expect(screen.getByText('Открыть Telegram-бот')).toBeInTheDocument()
  })

  it('hides Telegram CTA when not authenticated', () => {
    renderHero({ isAuthenticated: false })
    expect(screen.queryByText('Открыть Telegram-бот')).not.toBeInTheDocument()
  })
})
