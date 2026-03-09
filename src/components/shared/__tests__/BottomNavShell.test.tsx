import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Home, Search, User } from 'lucide-react'

let mockPathname = '/'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

import { BottomNavShell, type NavItem } from '../BottomNavShell'

const primary: NavItem[] = [
  { href: '/', icon: Home, label: 'Главная' },
  { href: '/search', icon: Search, label: 'Поиск' },
  { href: '/profile', icon: User, label: 'Профиль' },
]

const more: NavItem[] = [
  { href: '/settings', icon: Home, label: 'Настройки' },
  { href: '/about', icon: Home, label: 'О нас' },
]

const defaultIsActive = (pathname: string, href: string) =>
  href === '/' ? pathname === href : pathname.startsWith(href)

beforeEach(() => {
  mockPathname = '/'
})

describe('BottomNavShell', () => {
  it('renders primary tabs as links', () => {
    render(
      <BottomNavShell items={primary} ariaLabel="Навигация" isActive={defaultIsActive} />
    )
    expect(screen.getByText('Главная')).toBeInTheDocument()
    expect(screen.getByText('Поиск')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
    expect(screen.queryByText('Ещё')).not.toBeInTheDocument()
  })

  it('"Ещё" opens Sheet with more items', async () => {
    const user = userEvent.setup()
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )

    expect(screen.getByText('Ещё')).toBeInTheDocument()
    await user.click(screen.getByText('Ещё'))

    expect(screen.getByText('Настройки')).toBeInTheDocument()
    expect(screen.getByText('О нас')).toBeInTheDocument()
  })

  it('active tab has aria-current="page"', () => {
    mockPathname = '/search'
    render(
      <BottomNavShell items={primary} ariaLabel="Навигация" isActive={defaultIsActive} />
    )

    const searchLink = screen.getByText('Поиск').closest('a')
    expect(searchLink).toHaveAttribute('aria-current', 'page')

    const homeLink = screen.getByText('Главная').closest('a')
    expect(homeLink).not.toHaveAttribute('aria-current')
  })

  it('moreExtra renders inside Sheet', async () => {
    const user = userEvent.setup()
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        moreExtra={<div data-testid="extra-content">Extra</div>}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )

    await user.click(screen.getByText('Ещё'))
    expect(screen.getByTestId('extra-content')).toBeInTheDocument()
  })

  // M3 test
  it('nav height is additive (h-[calc(...)]) not h-14', () => {
    render(
      <BottomNavShell items={primary} ariaLabel="Навигация" isActive={defaultIsActive} />
    )
    const nav = screen.getByRole('navigation')
    expect(nav.className).toContain('h-[calc(')
    expect(nav.className).not.toContain('h-14')
  })

  it('"Ещё" button has aria-label', () => {
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    const moreBtn = screen.getByLabelText('Дополнительные разделы')
    expect(moreBtn).toBeInTheDocument()
  })

  it('renders badge on nav item when badge > 0', () => {
    const withBadge: NavItem[] = [
      { href: '/', icon: Home, label: 'Главная', badge: 5 },
      { href: '/search', icon: Search, label: 'Поиск' },
    ]
    render(
      <BottomNavShell items={withBadge} ariaLabel="Навигация" isActive={defaultIsActive} />
    )
    expect(screen.getByText('5')).toBeInTheDocument()
  })

  it('renders moreBadge on more button', () => {
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        moreBadge={3}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    expect(screen.getByText('3')).toBeInTheDocument()
  })
})
