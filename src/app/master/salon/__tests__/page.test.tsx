import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/master/salon',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href }, children),
}))

vi.mock('@/lib/api', () => ({
  salonsApi: {
    getMySalon: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    inviteMaster: vi.fn(),
    removeMaster: vi.fn(),
  },
  mastersApi: {
    getMyProfile: vi.fn(),
    list: vi.fn(),
  },
  salonMastersApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    replaceSchedule: vi.fn(),
    replaceServices: vi.fn(),
    listPublic: vi.fn(),
  },
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { role: 'MASTER' }, accessToken: 'tok' }),
}))

import SalonPage from '../page'
import { salonsApi, mastersApi } from '@/lib/api'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)
const mockGetMySalon = vi.mocked(salonsApi.getMySalon)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('SalonPage', () => {
  it('shows route guard for non-SALON_OWNER profile', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { profileType: 'INDIVIDUAL' } },
    } as never)

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Эта страница для владельцев салонов')).toBeInTheDocument()
    })
    expect(screen.getByText('Перейти в профиль')).toBeInTheDocument()
  })

  it('shows salon dashboard with tabs for SALON_OWNER', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { profileType: 'SALON_OWNER' } },
    } as never)
    mockGetMySalon.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Beauty Studio', primaryColor: '#000000', masterCount: 2, description: null },
      },
    } as never)

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Beauty Studio')).toBeInTheDocument()
    })
    expect(screen.getByText('2 мастер(ов)')).toBeInTheDocument()
    expect(screen.getByText('Инфо')).toBeInTheDocument()
    expect(screen.getByText('Мастера')).toBeInTheDocument()
  })

  it('info tab shows edit form with salon name', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { profileType: 'SALON_OWNER' } },
    } as never)
    mockGetMySalon.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Studio X', primaryColor: '#000', masterCount: 0, description: 'Desc' },
      },
    } as never)

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Studio X')).toBeInTheDocument()
    })
    expect(screen.getByDisplayValue('Studio X')).toBeInTheDocument()
    expect(screen.getByText('Публичная ссылка')).toBeInTheDocument()
  })

  it('masters tab shows add button', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { profileType: 'SALON_OWNER' } },
    } as never)
    mockGetMySalon.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Studio', primaryColor: '#000', masterCount: 0, description: null },
      },
    } as never)

    const user = userEvent.setup()
    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Мастера')).toBeInTheDocument()
    })
    await user.click(screen.getByText('Мастера'))

    await waitFor(() => {
      expect(screen.getByText('Добавить мастера')).toBeInTheDocument()
    })
  })
})
