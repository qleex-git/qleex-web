import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}))
vi.mock('@/lib/api', () => ({
  authApi: { updateMe: vi.fn() },
}))
vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

import ProfileEditPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/lib/api'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)
const mockUpdateMe = vi.mocked(authApi.updateMe)

const baseUser = {
  id: 'u1',
  name: 'Иван',
  role: 'CLIENT',
  status: 'ACTIVE',
  gender: 'NOT_SPECIFIED' as const,
  birthDate: null,
  createdAt: '2024-01-01T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ProfileEditPage', () => {
  it('returns null when not authenticated', () => {
    mockUseRequireAuth.mockReturnValue(false)
    mockUseAuthStore.mockReturnValue({ user: null, setUser: vi.fn() } as never)

    const { container } = render(<ProfileEditPage />)

    expect(container.innerHTML).toBe('')
  })

  it('seeds inputs from current user state', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({
      user: { ...baseUser, gender: 'FEMALE', birthDate: '1990-01-01' },
      setUser: vi.fn(),
    } as never)

    render(<ProfileEditPage />)

    const nameInput = screen.getByTestId('profile-name-input') as HTMLInputElement
    expect(nameInput.value).toBe('Иван')
    expect(screen.getByTestId('demographics-gender-female')).toBeChecked()
    expect(screen.getByTestId('demographics-birth-date')).toHaveValue('1990-01-01')
  })

  it('blocks Save when name is empty', async () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { ...baseUser, name: '' }, setUser: vi.fn() } as never)

    render(<ProfileEditPage />)

    expect(screen.getByTestId('profile-edit-save-btn')).toBeDisabled()
  })

  it('calls updateMe with name + gender + birthDate on Save', async () => {
    const setUser = vi.fn()
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: baseUser, setUser } as never)
    mockUpdateMe.mockResolvedValue({
      data: { success: true, data: { ...baseUser, name: 'Анна' } },
    } as never)

    const user = userEvent.setup({ delay: null })
    render(<ProfileEditPage />)

    const nameInput = screen.getByTestId('profile-name-input')
    await user.clear(nameInput)
    await user.type(nameInput, 'Анна')
    await user.click(screen.getByTestId('demographics-gender-female'))
    await user.click(screen.getByTestId('profile-edit-save-btn'))

    await waitFor(() => {
      expect(mockUpdateMe).toHaveBeenCalledWith({
        name: 'Анна',
        // Echoed back so the unconditional backend assignment doesn't wipe it
        // (null here because baseUser has no avatar).
        avatarUrl: null,
        gender: 'FEMALE',
        birthDate: undefined,
      })
    })
    expect(setUser).toHaveBeenCalled()
  })

  it('disables Save when birth-date is sub-18', async () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: baseUser, setUser: vi.fn() } as never)

    const user = userEvent.setup({ delay: null })
    render(<ProfileEditPage />)

    const today = new Date()
    const tenYearsAgo = new Date(today)
    tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10)
    const dateValue = tenYearsAgo.toISOString().slice(0, 10)

    const dateInput = screen.getByTestId('demographics-birth-date')
    await user.clear(dateInput)
    await user.type(dateInput, dateValue)

    expect(screen.getByText(/Сервис доступен с 18 лет/i)).toBeInTheDocument()
    expect(screen.getByTestId('profile-edit-save-btn')).toBeDisabled()
  })
})
