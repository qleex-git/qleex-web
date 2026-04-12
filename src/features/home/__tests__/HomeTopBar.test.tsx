import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((sel) => sel ? sel({ isAuthenticated: false, user: null }) : { isAuthenticated: false, user: null }),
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
    expect(screen.getByText(/Войти/)).toBeInTheDocument()
  })
})
