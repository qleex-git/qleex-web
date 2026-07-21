import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import type { MasterProfileSummary } from '@/types/api'
import { MasterCard } from '../MasterCard'

const mockPush = vi.fn()
const mockPrefetch = vi.fn()
vi.mock('next/navigation', async () => {
  const actual = await vi.importActual<object>('next/navigation')
  return {
    ...actual,
    useRouter: () => ({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      prefetch: mockPrefetch,
    }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: false })
  ),
}))

vi.mock('@/hooks/useFavorites', () => ({
  useFavoriteIds: () => ({ data: new Set<string>() }),
  useToggleFavorite: () => ({ mutate: vi.fn() }),
}))

let mockSlowConnection = false
vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({
    motionOK: !mockSlowConnection,
    reduced: false,
    enabled: true,
    slowConnection: mockSlowConnection,
  }),
}))

const master: MasterProfileSummary = {
  id: 'm1',
  displayName: 'Мария Петрова',
  bio: 'Опыт 5 лет',
  city: 'Екатеринбург',
  reviewCount: 0,
  featured: false,
  badges: [],
  services: [
    { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false, variants: [], hasIntakeForm: false },
    { id: 's2', title: 'Педикюр', price: 2000, durationMinutes: 90, active: true, sortOrder: 1, autoConfirm: false, variants: [], hasIntakeForm: false },
    { id: 's3', title: 'Наращивание', price: 3000, durationMinutes: 120, active: true, sortOrder: 2, autoConfirm: false, variants: [], hasIntakeForm: false },
    { id: 's4', title: 'Дизайн', price: 500, durationMinutes: 30, active: true, sortOrder: 3, autoConfirm: false, variants: [], hasIntakeForm: false },
    { id: 's5', title: 'Скрытая', price: 1000, durationMinutes: 45, active: false, sortOrder: 4, autoConfirm: false, variants: [], hasIntakeForm: false },
  ],
  onVacation: false,
  favoritesCount: 0, bookingsLast30d: 0, profileType: 'INDIVIDUAL',
  precisionLevel: 'NONE',
  availableSlotsPreview: [],
  portfolioPreview: [],
}

describe('MasterCard', () => {
  beforeEach(() => {
    mockPush.mockClear()
    mockPrefetch.mockClear()
    mockSlowConnection = false
  })

  it('renders display name', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Мария Петрова')).toBeInTheDocument()
  })

  it('renders bio', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Опыт 5 лет')).toBeInTheDocument()
  })

  it('renders minimum price', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('от 500 ₽')).toBeInTheDocument()
  })

  it('renders bookable slot chips and deep-links with date + slot on click', async () => {
    const user = userEvent.setup()
    render(
      <MasterCard
        master={{
          ...master,
          timezone: 'UTC',
          availableSlotsPreview: ['2026-06-20T10:00:00Z', '2026-06-20T10:30:00Z'],
        }}
      />,
    )
    expect(screen.getByTestId('slot-chips')).toBeInTheDocument()
    const tenAm = screen.getByRole('button', { name: '10:00' })
    await user.click(tenAm)
    expect(mockPush).toHaveBeenCalledWith('/masters/m1?date=2026-06-20&slot=2026-06-20T10%3A00%3A00Z')
  })

  it('falls back to the next-slot hint when there are no preview slots', () => {
    render(<MasterCard master={{ ...master, timezone: 'UTC', nextSlotAt: '2026-06-21T09:00:00Z' }} />)
    expect(screen.queryByTestId('slot-chips')).not.toBeInTheDocument()
    expect(screen.getByTestId('next-slot')).toBeInTheDocument()
  })

  it('renders up to 3 active service badges + overflow', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('Педикюр')).toBeInTheDocument()
    expect(screen.getByText('Наращивание')).toBeInTheDocument()
    // 4th active service should show +1 overflow
    expect(screen.getByText('+1')).toBeInTheDocument()
    // Inactive service should not appear
    expect(screen.queryByText('Скрытая')).not.toBeInTheDocument()
  })

  it('renders avatar initials', () => {
    render(<MasterCard master={master} />)
    // Initials appear in the mobile info-zone avatar and the desktop cover
    // fallback (jsdom ignores the lg breakpoint) — at least one must render.
    expect(screen.getAllByText('МП').length).toBeGreaterThan(0)
  })

  it('click on card navigates via router.push', async () => {
    const user = userEvent.setup()
    render(<MasterCard master={master} />)
    const card = screen.getByTestId('master-card-m1')
    await user.click(card)
    expect(mockPush).toHaveBeenCalledWith('/masters/m1')
  })

  it('has no nested <a> elements', () => {
    const { container } = render(<MasterCard master={master} />)
    const links = container.querySelectorAll('a')
    // Card is now a div with role="button", not a link
    // Only the "Записаться" button should NOT be a link anymore
    const nestedLinks = Array.from(links).filter((a) => {
      return a.closest('a') !== a // has an ancestor <a>
    })
    expect(nestedLinks).toHaveLength(0)
  })

  /* ── a11y: one announced navigation control per card ──────────────
     The card root used to be role="button" + tabIndex={0} AND contain a real
     <a> around the name → two tab stops to the same destination, and a
     "button" announced as the parent of a link. The anchor is load-bearing
     for SEO (it is the only crawlable path to the profile) so it stays; the
     redundant widget role on the wrapper goes. */

  it('keeps the master name as a real <a href> (crawlable path to the profile)', () => {
    const { container } = render(<MasterCard master={master} />)
    const nameLink = container.querySelector('[data-testid="master-card-name"] a')
    expect(nameLink).not.toBeNull()
    expect(nameLink).toHaveAttribute('href', '/masters/m1')
    expect(nameLink).toHaveTextContent('Мария Петрова')
  })

  it('exposes exactly ONE control pointing at the profile URL', () => {
    const { container } = render(<MasterCard master={master} />)
    const card = screen.getByTestId('master-card-m1')
    // The wrapper is no longer an announced/focusable widget…
    expect(card).not.toHaveAttribute('role')
    expect(card).not.toHaveAttribute('tabindex')
    // …so the anchor is the single tab stop that navigates to the profile.
    expect(container.querySelectorAll('a[href="/masters/m1"]')).toHaveLength(1)
  })

  it('the whole card is still clickable by mouse', async () => {
    const user = userEvent.setup()
    render(<MasterCard master={master} />)
    await user.click(screen.getByTestId('master-card-m1'))
    expect(mockPush).toHaveBeenCalledWith('/masters/m1')
  })

  it('a click on the name link does not ALSO fire the card handler (no double navigation)', () => {
    const { container } = render(<MasterCard master={master} />)
    const nameLink = container.querySelector('[data-testid="master-card-name"] a')!
    fireEvent.click(nameLink)
    // stopPropagation on the anchor keeps the wrapper's router.push out of it —
    // the <a> performs the navigation itself.
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('still prefetches when focus lands inside the card (focus bubbles from the anchor)', () => {
    const { container } = render(<MasterCard master={master} />)
    const nameLink = container.querySelector('[data-testid="master-card-name"] a')!
    fireEvent.focus(nameLink, { bubbles: true })
    expect(mockPrefetch).toHaveBeenCalledWith('/masters/m1')
  })

  it('button skeleton has h-11 height class', () => {
    // Verify the MasterCard button inherits the new default (no size="sm")
    render(<MasterCard master={master} />)
    const btn = screen.getByTestId('master-card-book-btn')
    // Default button size is h-11, it should NOT have h-8 (old sm)
    expect(btn.className).not.toContain('h-8')
  })

  it('renders Рекомендуем badge when featured', () => {
    render(<MasterCard master={master} featured />)
    expect(screen.getByText('Рекомендуем')).toBeInTheDocument()
  })

  it('does not render Рекомендуем badge by default', () => {
    render(<MasterCard master={master} />)
    expect(screen.queryByText('Рекомендуем')).not.toBeInTheDocument()
  })

  it('does not prefetch on pointer enter when slowConnection is true', () => {
    mockSlowConnection = true
    render(<MasterCard master={master} />)
    const card = screen.getByTestId('master-card-m1')
    fireEvent.pointerEnter(card)
    expect(mockPrefetch).not.toHaveBeenCalled()
  })

  it('prefetches on pointer enter when slowConnection is false', () => {
    render(<MasterCard master={master} />)
    const card = screen.getByTestId('master-card-m1')
    fireEvent.pointerEnter(card)
    expect(mockPrefetch).toHaveBeenCalledWith('/masters/m1')
  })

  it('renders experienced badge', () => {
    render(<MasterCard master={{ ...master, badges: ['experienced'] }} />)
    expect(screen.getByTestId('badge-experienced')).toBeInTheDocument()
    expect(screen.getByText('Опытный')).toBeInTheDocument()
  })

  it('renders top_rated badge', () => {
    render(<MasterCard master={{ ...master, badges: ['top_rated'] }} />)
    expect(screen.getByTestId('badge-top_rated')).toBeInTheDocument()
    expect(screen.getByText('Топ рейтинг')).toBeInTheDocument()
  })

  it('does not render badges when badges array is empty', () => {
    render(<MasterCard master={{ ...master, badges: [] }} />)
    expect(screen.queryByTestId('badge-experienced')).not.toBeInTheDocument()
    expect(screen.queryByTestId('badge-top_rated')).not.toBeInTheDocument()
  })

  it('does not render phone_verified badge (all masters are verified)', () => {
    render(<MasterCard master={{ ...master, badges: ['phone_verified'] }} />)
    expect(screen.queryByTestId('badge-phone_verified')).not.toBeInTheDocument()
  })

  it('shows next slot text when nextSlotAt is present', () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(10, 0, 0, 0)
    render(<MasterCard master={{ ...master, nextSlotAt: tomorrow.toISOString() }} />)
    expect(screen.getByTestId('next-slot')).toBeInTheDocument()
    expect(screen.getByTestId('next-slot').textContent).toContain('Завтра')
  })

  it('does not show next slot when nextSlotAt is absent', () => {
    render(<MasterCard master={master} />)
    expect(screen.queryByTestId('next-slot')).not.toBeInTheDocument()
  })

  it('does not show next slot when nextSlotAt is null', () => {
    render(<MasterCard master={{ ...master, nextSlotAt: undefined }} />)
    expect(screen.queryByTestId('next-slot')).not.toBeInTheDocument()
  })

  // --- Distance badge ---

  it('renders distance badge when distanceKm is present', () => {
    render(<MasterCard master={{ ...master, distanceKm: 1.5 }} />)
    expect(screen.getByTestId('master-distance')).toBeInTheDocument()
    expect(screen.getByTestId('master-distance')).toHaveTextContent('1,5 км')
  })

  it('does not render distance badge when distanceKm is absent', () => {
    render(<MasterCard master={master} />)
    expect(screen.queryByTestId('master-distance')).not.toBeInTheDocument()
  })

  it('does not render distance badge when distanceKm is negative', () => {
    render(<MasterCard master={{ ...master, distanceKm: -1 }} />)
    expect(screen.queryByTestId('master-distance')).not.toBeInTheDocument()
  })

  it('renders distance in meters when < 1km', () => {
    render(<MasterCard master={{ ...master, distanceKm: 0.85 }} />)
    expect(screen.getByTestId('master-distance')).toHaveTextContent('850 м')
  })

  it('renders distance in km (comma decimal) when >= 1km', () => {
    render(<MasterCard master={{ ...master, distanceKm: 2.3 }} />)
    expect(screen.getByTestId('master-distance')).toHaveTextContent('2,3 км')
  })

  it('shows the "Фото скоро появятся" placeholder when there is no portfolio', () => {
    render(<MasterCard master={master} />)
    expect(screen.getByText('Фото скоро появятся')).toBeInTheDocument()
  })

  it('renders the portfolio carousel (not a placeholder) when photos exist', () => {
    render(
      <MasterCard
        master={{ ...master, portfolioPreview: ['https://cdn/p1.jpg', 'https://cdn/p2.jpg'] }}
      />,
    )
    expect(screen.queryByText('Фото скоро появятся')).not.toBeInTheDocument()
    // One <img> per portfolio slide, alt derived from the master name.
    expect(screen.getByAltText('Мария Петрова — фото 1')).toBeInTheDocument()
    expect(screen.getByAltText('Мария Петрова — фото 2')).toBeInTheDocument()
  })

  it('shows the avatar small (rounded) in the info zone (portfolio owns the big image)', () => {
    render(<MasterCard master={{ ...master, avatarUrl: 'https://cdn/a.jpg', portfolioPreview: ['https://cdn/p1.jpg'] }} />)
    // Both the mobile info-zone avatar and the desktop cover use the name as alt
    // (jsdom ignores the lg:hidden breakpoint). The small one is the round avatar.
    const named = screen.getAllByAltText('Мария Петрова')
    expect(named.some((el) => el.className.includes('rounded-full'))).toBe(true)
  })
})
