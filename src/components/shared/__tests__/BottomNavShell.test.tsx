import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Home, Search, User } from 'lucide-react'

let mockPathname = '/'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

import { BottomNavShell, type NavItem } from '../BottomNavShell'
import { expectDrawerDismissed } from '@/test/drawer-assertions'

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

  // WCAG 2.5.3 Label in Name: the accessible name must CONTAIN the visible
  // label, otherwise «нажми Ещё» in voice control matches nothing. The old
  // aria-label («Дополнительные разделы») replaced the visible word outright.
  it('"Ещё" button\'s accessible name contains its visible label (WCAG 2.5.3)', () => {
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    const moreBtn = screen.getByRole('button', { name: /Ещё/ })
    expect(moreBtn).toBeInTheDocument()
    expect(screen.queryByLabelText('Дополнительные разделы')).not.toBeInTheDocument()
  })

  it('"Ещё" declares that it opens a dialog and whether it is open', async () => {
    const user = userEvent.setup()
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    // Held by reference: once the drawer is open Radix aria-hides the nav
    // behind it, so a role query can no longer reach the trigger.
    const moreBtn = screen.getByRole('button', { name: /Ещё/ })
    expect(moreBtn).toHaveAttribute('aria-haspopup', 'dialog')
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false')

    await user.click(moreBtn)
    expect(moreBtn).toHaveAttribute('aria-expanded', 'true')
  })

  // aria-current="page" on a <button> that navigates nowhere is a lie: the
  // button is not the current page, it opens a sheet that contains it. The
  // «one of my sections is active» state belongs in the name + a visual marker.
  it('never puts aria-current on the "Ещё" button, but still announces an active section', () => {
    mockPathname = '/settings'
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    const moreBtn = screen.getByRole('button', { name: /Ещё/ })
    expect(moreBtn).not.toHaveAttribute('aria-current')
    expect(moreBtn).toHaveAttribute('data-active', 'true')
    expect(moreBtn).toHaveAccessibleName(/текущий раздел/)
  })

  it('does not claim an active section when none of the "Ещё" items match', () => {
    mockPathname = '/'
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    const moreBtn = screen.getByRole('button', { name: /Ещё/ })
    expect(moreBtn).toHaveAttribute('data-active', 'false')
    expect(moreBtn).toHaveAccessibleName(/^Ещё$/)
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

// ── M7 — «Ещё» is a vaul Drawer with detents, a grabber and a 44px close ──
describe('BottomNavShell — «Ещё» drawer (M7)', () => {
  async function openMore() {
    const user = userEvent.setup()
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    await user.click(screen.getByText('Ещё'))
    return user
  }

  it('renders the vaul drawer primitive, not the Radix bottom sheet', async () => {
    await openMore()
    const content = document.querySelector('[data-slot="drawer-content"]')
    expect(content).not.toBeNull()
    expect(content).toHaveAttribute('data-vaul-drawer-direction', 'bottom')
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull()
  })

  it('declares snap detents (partial open → expand)', async () => {
    await openMore()
    const content = document.querySelector('[data-slot="drawer-content"]')!
    expect(content).toHaveAttribute('data-vaul-snap-points', 'true')
  })

  it('renders a drag grabber inside the drawer', async () => {
    await openMore()
    expect(document.querySelector('[data-slot="drawer-grabber"]')).not.toBeNull()
  })

  it('has a close control with an accessible name and a 44px box', async () => {
    await openMore()
    const close = screen.getByRole('button', { name: 'Закрыть' })
    expect(close.className).toContain('size-11')
  })

  // vaul defaults `autoFocus` to false and preventDefaults Radix's
  // onOpenAutoFocus — without opting back in, a keyboard/switch-control user
  // stays on the trigger and Tab escapes into DOM order. Regression guard for
  // the Sheet → Drawer migration.
  it('moves focus into the drawer on open', async () => {
    await openMore()
    const content = document.querySelector('[data-slot="drawer-content"]')!
    await waitFor(() => {
      expect(document.activeElement).not.toBe(document.body)
      expect(content.contains(document.activeElement)).toBe(true)
    })
  })

  // vaul's `shouldDrag` treats the whole surface as draggable and exempts only
  // `data-vaul-no-drag` subtrees; at the 60% detent the list is not scrollable,
  // so unmarked rows turn a wobbly thumb tap into a drag-to-expand.
  it('exempts the rows and the extra slot from vaul drag capture', async () => {
    const user = userEvent.setup()
    render(
      <BottomNavShell
        items={primary}
        moreItems={more}
        moreExtra={<button type="button">Войти</button>}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
    await user.click(screen.getByText('Ещё'))

    for (const label of ['Настройки', 'О нас']) {
      const row = screen.getByText(label).closest('a')!
      expect(row.closest('[data-vaul-no-drag]')).not.toBeNull()
    }
    expect(screen.getByText('Войти').closest('[data-vaul-no-drag]')).not.toBeNull()
    // The grabber must stay draggable — it is the intended drag affordance.
    const grabber = document.querySelector('[data-slot="drawer-grabber"]')!
    expect(grabber.closest('[data-vaul-no-drag]')).toBeNull()
  })

  it('the close control dismisses the drawer', async () => {
    const user = await openMore()
    const content = document.querySelector('[data-slot="drawer-content"]')!
    expect(content).toHaveAttribute('data-state', 'open')
    await user.click(screen.getByRole('button', { name: 'Закрыть' }))
    await expectDrawerDismissed()
  })
})

// ── A11y — the sheet's lower rows must be reachable WITHOUT a drag gesture ──
//
// The 60% detent keeps the list `overflow-hidden` on purpose: vaul only lets a
// vertical drag reach the sheet when the surface under the thumb is not a
// live scroller, so making the list permanently scrollable would kill the
// drag-to-expand gesture. But a switch-control user, a user with a tremor and
// anyone on an external keyboard has no drag — for them the rows below the fold
// simply do not exist. The fix keeps the gesture for the finger and promotes
// the sheet to its full detent the moment the interaction is NOT a pointer one.
describe('BottomNavShell — «Ещё» reachability without a drag (a11y)', () => {
  const manyMore: NavItem[] = [
    { href: '/settings', icon: Home, label: 'Настройки' },
    { href: '/about', icon: Home, label: 'О нас' },
    { href: '/help', icon: Home, label: 'Помощь' },
    { href: '/legal', icon: Home, label: 'Документы' },
  ]

  function renderShell() {
    render(
      <BottomNavShell
        items={primary}
        moreItems={manyMore}
        ariaLabel="Навигация"
        isActive={defaultIsActive}
      />
    )
  }

  const list = () => screen.getByTestId('more-nav-list')

  it('a pointer open keeps the small detent — the list stays drag-first', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Ещё/ }))
    expect(list().className).toContain('overflow-hidden')
    expect(list().className).not.toContain('overflow-y-auto')
  })

  it('shows a visual hint that the list is clipped at the small detent', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Ещё/ }))
    const hint = screen.getByTestId('more-nav-clipped-hint')
    expect(hint).toBeInTheDocument()
    expect(hint).toHaveAttribute('aria-hidden', 'true')
  })

  it('opens straight at the full, scrollable detent when activated with Enter', async () => {
    const user = userEvent.setup()
    renderShell()
    screen.getByRole('button', { name: /Ещё/ }).focus()
    await user.keyboard('{Enter}')

    expect(screen.getByText('Документы')).toBeInTheDocument()
    expect(list().className).toContain('overflow-y-auto')
    expect(list().className).not.toContain('overflow-hidden')
    expect(screen.queryByTestId('more-nav-clipped-hint')).not.toBeInTheDocument()
  })

  it('opens straight at the full, scrollable detent when activated with Space', async () => {
    const user = userEvent.setup()
    renderShell()
    screen.getByRole('button', { name: /Ещё/ }).focus()
    await user.keyboard('{ }')
    expect(list().className).toContain('overflow-y-auto')
  })

  it('promotes a pointer-opened sheet to the scrollable detent as soon as focus reaches a row', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Ещё/ }))
    expect(list().className).toContain('overflow-hidden')

    // Switch control / external keyboard / AT all arrive the same way: focus
    // lands on a row. No drag is involved, so the sheet must open up itself.
    screen.getByText('Помощь').closest('a')!.focus()
    await waitFor(() => expect(list().className).toContain('overflow-y-auto'))
    expect(list().className).not.toContain('overflow-hidden')
  })

  // Isolates the keydown path from the focus one: a switch-control user who is
  // already parked inside the list and presses a key must get the scroller too.
  it('promotes on a key press inside the list too (arrow / Home paging)', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Ещё/ }))
    expect(list().className).toContain('overflow-hidden')

    fireEvent.keyDown(list(), { key: 'ArrowDown' })
    await waitFor(() => expect(list().className).toContain('overflow-y-auto'))
  })

  it('reopening after a keyboard promotion starts small again for the finger', async () => {
    const user = userEvent.setup()
    renderShell()
    const trigger = screen.getByRole('button', { name: /Ещё/ })
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(list().className).toContain('overflow-y-auto')

    await user.click(screen.getByRole('button', { name: 'Закрыть' }))
    await expectDrawerDismissed()

    await user.click(trigger)
    expect(list().className).toContain('overflow-hidden')
  })
})
