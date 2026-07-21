import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { useAuthStore } from '@/stores/auth'
import { HostContextProvider } from '@/hooks/useHostContext'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/masters',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useNotifications', () => ({
  useUnreadCount: () => ({ data: 3 }),
  UNREAD_KEY: ['notifications', 'unread-count'],
}))

vi.mock('@/hooks/useChatInbox', () => ({
  useChatUnreadTotal: () => ({ data: 0 }),
}))

import { BottomNav } from '../BottomNav'

function renderWithCtx(ctx = 'dev') {
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(BottomNav)
    )
  )
}

const openMore = () =>
  // WCAG 2.5.3: the trigger's accessible name now starts with its visible
  // label instead of replacing it (see BottomNavShell).
  fireEvent.click(screen.getByRole('button', { name: /Ещё/ }))

// audit #3: the client bar is 4 primary tabs + «Ещё», and it is state-aware —
// an anonymous visitor gets a browse-first public row (never a login wall),
// a signed-in user gets the full personal set.
describe('BottomNav — state-aware 4 primary + «Ещё» (audit #3)', () => {
  describe('anonymous — browse-first, no login walls', () => {
    beforeEach(() => {
      useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false } as never)
    })

    it('renders a public browse-first primary bar', () => {
      renderWithCtx()
      expect(screen.getByText('Мастера')).toBeInTheDocument()
      expect(screen.getByText('Салоны')).toBeInTheDocument()
      expect(screen.getByText('Категории')).toBeInTheDocument()
      expect(screen.getByText('Помощь')).toBeInTheDocument()
    })

    it('does NOT surface login-walled tabs in the primary bar', () => {
      renderWithCtx()
      // Personal destinations require a session — an anon must never be dropped
      // onto their login wall straight from the primary bar.
      expect(screen.queryByText('Записи')).not.toBeInTheDocument()
      expect(screen.queryByText('Избранное')).not.toBeInTheDocument()
    })

    it('every primary tab is a real public link', () => {
      renderWithCtx()
      expect(screen.getByText('Мастера').closest('a')?.getAttribute('href')).toBe('/masters')
      expect(screen.getByText('Салоны').closest('a')?.getAttribute('href')).toBe('/salons')
    })

    it('«Ещё» funnels the anon to sign-in (Войти CTA) alongside public overflow', async () => {
      renderWithCtx()
      openMore()
      expect(await screen.findByText('О сервисе')).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: /Войти или зарегистрироваться/ }),
      ).toBeInTheDocument()
    })
  })

  describe('authenticated — full personal set', () => {
    beforeEach(() => {
      useAuthStore.setState({ accessToken: 'token', isAuthenticated: true } as never)
    })

    it('renders the full primary bar', () => {
      renderWithCtx()
      expect(screen.getByText('Мастера')).toBeInTheDocument()
      expect(screen.getByText('Записи')).toBeInTheDocument()
      expect(screen.getByText('Чаты')).toBeInTheDocument()
      expect(screen.getByText('Избранное')).toBeInTheDocument()
      // «Салоны» moves out of the primary bar once signed in.
      expect(screen.queryByText('Салоны')).not.toBeInTheDocument()
    })

    it('primary links resolve to real pages', () => {
      renderWithCtx()
      expect(screen.getByText('Записи').closest('a')?.getAttribute('href')).toBe('/bookings')
      expect(screen.getByText('Мастера').closest('a')?.getAttribute('href')).toBe('/masters')
    })

    it('rolls the notifications unread count up onto «Ещё»', () => {
      renderWithCtx()
      // Notifications live in «Ещё» when signed in; its unread surfaces on the button.
      expect(screen.getByText('3')).toBeInTheDocument()
    })

    it('«Ещё» holds profile + notifications', async () => {
      renderWithCtx()
      openMore()
      expect(await screen.findByText('Профиль')).toBeInTheDocument()
      expect(screen.getByText('Уведомления')).toBeInTheDocument()
    })
  })
})
