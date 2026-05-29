import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { useAuthStore } from '@/stores/auth'

// `hydrated: true` + `refreshing: false` mirrors the post-hydration steady
// state — required so the topbar renders the actual "Войти" button rather
// than the pre-hydration placeholder (which would also contain the text but
// be invisible). See HomeTopBar.tsx `authResolving` block.
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((sel) => {
    const state = { isAuthenticated: false, user: null, hydrated: true, refreshing: false }
    return sel ? sel(state) : state
  }),
}))

vi.mock('@/stores/city', () => ({
  useCityStore: vi.fn(() => ({ selectedCity: { id: 'ekb', name: 'Екатеринбург' }, setCity: vi.fn() })),
  FALLBACK_CITIES: [{ id: 'ekb', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg' }],
}))

vi.mock('@/hooks/useCities', () => ({ useCities: () => ({ data: undefined }) }))
vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))

import { HomeTopBar } from '../HomeTopBar'

describe('HomeTopBar', () => {
  it('renders Qleex logo', () => {
    render(<HomeTopBar scrollY={0} isAuthenticated={false} onLogin={vi.fn()} onCreateProfile={vi.fn()} />)
    expect(screen.getByText('Qleex')).toBeInTheDocument()
  })

  it('shows login button when not authenticated', () => {
    render(<HomeTopBar scrollY={0} isAuthenticated={false} onLogin={vi.fn()} onCreateProfile={vi.fn()} />)
    // The visible login is a real <button>; the pre-hydration placeholder
    // would be an aria-hidden <div> with the same text — assert on the role.
    expect(screen.getByRole('button', { name: /Войти/ })).toBeInTheDocument()
  })

  it('renders an invisible placeholder instead of "Войти" while auth state is resolving (F5 flash regression)', () => {
    // Before zustand-persist rehydrates, `hydrated` is false. Without the
    // placeholder gate, returning users see the "Войти" button render
    // briefly and flip to the avatar — visible flash on every reload.
    ;(useAuthStore as unknown as ReturnType<typeof vi.fn>).mockImplementation((sel?: (s: unknown) => unknown) => {
      const state = { isAuthenticated: false, user: null, hydrated: false, refreshing: false }
      return sel ? sel(state) : state
    })
    render(<HomeTopBar scrollY={0} isAuthenticated={false} onLogin={vi.fn()} onCreateProfile={vi.fn()} />)
    // No real button, no avatar — only the invisible placeholder (which
    // contains the same text for layout-preservation, marked aria-hidden).
    expect(screen.queryByRole('button', { name: /Войти/ })).toBeNull()
    const placeholder = screen.getByText('Войти', { selector: '[aria-hidden="true"]' })
    expect(placeholder).toHaveClass('invisible')
  })
})
