import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

let mockAuthed = true
const mockLogout = vi.fn()

vi.mock('@/lib/api', () => ({ authApi: { staffChangePassword: vi.fn() } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isAuthenticated: mockAuthed, logout: mockLogout }),
}))

import StaffChangePasswordPage from '../page'
import { authApi } from '@/lib/api'

const mockChange = vi.mocked(authApi.staffChangePassword)

beforeEach(() => {
  vi.clearAllMocks()
  mockAuthed = true
})

describe('StaffChangePasswordPage', () => {
  it('shows session-not-found when unauthenticated', () => {
    mockAuthed = false
    render(<StaffChangePasswordPage />)
    expect(screen.getByText('Сессия не найдена')).toBeInTheDocument()
  })

  it('submits current + new password and logs out on success', async () => {
    mockChange.mockResolvedValue({ data: { data: null } } as never)
    render(<StaffChangePasswordPage />)

    const [current, next, confirm] = screen.getAllByLabelText(/пароль/i)
    fireEvent.change(current!, { target: { value: 'TempPass123!x' } })
    fireEvent.change(next!, { target: { value: 'NewValidPass1!' } })
    fireEvent.change(confirm!, { target: { value: 'NewValidPass1!' } })
    fireEvent.click(screen.getByText('Сохранить пароль'))

    await waitFor(() => expect(mockChange).toHaveBeenCalledWith('TempPass123!x', 'NewValidPass1!'))
    await waitFor(() => expect(mockLogout).toHaveBeenCalled())
  })

  it('disables submit when new password fails policy', () => {
    render(<StaffChangePasswordPage />)
    const [current, next, confirm] = screen.getAllByLabelText(/пароль/i)
    fireEvent.change(current!, { target: { value: 'whatever' } })
    fireEvent.change(next!, { target: { value: 'short' } }) // <12, no special
    fireEvent.change(confirm!, { target: { value: 'short' } })
    expect(screen.getByText('Сохранить пароль').closest('button')).toBeDisabled()
  })
})
